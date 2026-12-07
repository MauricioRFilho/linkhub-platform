"use client";

import { useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Section, Database, Json } from "@/types/database";
import type { Preset } from "@/lib/blocks/presets";
import { triggerProfileRevalidation } from "@/lib/cache/revalidate-profile";

type NewSection = Omit<Section, "id" | "created_at" | "profile_id">;
type SectionUpdate = Database["public"]["Tables"]["sections"]["Update"];

interface UseLinksReturn {
  saving: boolean;
  error: string | null;
  addSection: (section: NewSection) => Promise<Section | null>;
  updateSection: (id: string, updates: SectionUpdate) => Promise<boolean>;
  deleteSection: (id: string) => Promise<boolean>;
  reorderSections: (updates: Array<{ id: string; sort_order: number }>) => Promise<boolean>;
  toggleActive: (id: string, active: boolean) => Promise<boolean>;
  applyPreset: (preset: Preset, currentSectionsCount: number) => Promise<boolean>;
  publishPanelWithChildren: (panelId: string, childIds: string[]) => Promise<boolean>;
  duplicateSection: (section: Section, children?: Section[]) => Promise<boolean>;
}

/**
 * CRUD operations for blocks and panels.
 * All mutations respect RLS — only the authenticated user's sections can be modified.
 */
export function useLinks(): UseLinksReturn {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  const addSection = useCallback(
    async (section: NewSection): Promise<Section | null> => {
      setSaving(true);
      setError(null);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Não autenticado");

        const { data, error: err } = await supabase
          .from("sections")
          .insert({ ...section, profile_id: user.id })
          .select()
          .single();

        if (err) throw err;
        triggerProfileRevalidation();
        return data;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao adicionar");
        return null;
      } finally {
        setSaving(false);
      }
    },
    [supabase]
  );

  const updateSection = useCallback(
    async (id: string, updates: SectionUpdate): Promise<boolean> => {
      setSaving(true);
      setError(null);
      try {
        const { error: err } = await supabase
          .from("sections")
          .update(updates)
          .eq("id", id);

        if (err) throw err;
        triggerProfileRevalidation();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao atualizar");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [supabase]
  );

  const deleteSection = useCallback(
    async (id: string): Promise<boolean> => {
      setSaving(true);
      setError(null);
      try {
        const { error: err } = await supabase
          .from("sections")
          .delete()
          .eq("id", id);

        if (err) throw err;
        triggerProfileRevalidation();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao deletar");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [supabase]
  );

  /**
   * Persists explicit sort_order deltas for reordered blocks.
   *
   * Why: sending only rows whose sort_order actually changed avoids issuing N
   * redundant UPDATE queries on large profiles and returns early on no-ops.
   */
  const reorderSections = useCallback(
    async (updates: Array<{ id: string; sort_order: number }>): Promise<boolean> => {
      if (updates.length === 0) return true;

      setSaving(true);
      setError(null);
      try {
        const results = await Promise.all(
          updates.map(({ id, sort_order }) =>
            supabase.from("sections").update({ sort_order }).eq("id", id)
          )
        );
        const failed = results.find((r) => r.error);
        if (failed?.error) throw failed.error;

        triggerProfileRevalidation();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao reordenar");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [supabase]
  );

  const toggleActive = useCallback(
    async (id: string, active: boolean): Promise<boolean> => {
      return updateSection(id, { active });
    },
    [updateSection]
  );

  const applyPreset = useCallback(
    async (preset: Preset, currentSectionsCount: number): Promise<boolean> => {
      setSaving(true);
      setError(null);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Não autenticado");

        // 1. Create panel
        const { data: panel, error: panelErr } = await supabase
          .from("sections")
          .insert({
            profile_id: user.id,
            type: preset.panel.type,
            title: preset.panel.title,
            layout: preset.panel.layout ?? "spotlight",
            config: (preset.panel.config ?? {}) as Json,
            ends_at: preset.panel.ends_at ?? null,
            sort_order: currentSectionsCount,
            active: false,
          })
          .select()
          .single();

        if (panelErr || !panel) throw panelErr ?? new Error("Falha ao criar painel do preset");

        // 2. Create children
        if (preset.children.length > 0) {
          const childrenInserts = preset.children.map((child, idx) => ({
            profile_id: user.id,
            parent_id: panel.id,
            type: child.type,
            title: child.title,
            subtitle: child.subtitle ?? null,
            url: child.url ?? null,
            emoji: child.emoji ?? null,
            store: child.store ?? null,
            config: (child.config ?? {}) as Json,
            sort_order: idx,
            active: false,
          }));

          const { error: childrenErr } = await supabase
            .from("sections")
            .insert(childrenInserts);

          if (childrenErr) throw childrenErr;
        }

        triggerProfileRevalidation();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao aplicar preset");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [supabase]
  );

  /**
   * Publishes a draft preset panel and all of its child blocks together.
   *
   * Why: preset panels are inserted with `active: false` so placeholder links
   * and coupon codes stay off public profiles until reviewed; once ready, the
   * creator can publish the whole group in one action.
   */
  const publishPanelWithChildren = useCallback(
    async (panelId: string, childIds: string[]): Promise<boolean> => {
      setSaving(true);
      setError(null);
      try {
        const ids = Array.from(new Set([panelId, ...childIds]));
        const { error: err } = await supabase
          .from("sections")
          .update({ active: true })
          .in("id", ids);

        if (err) throw err;
        triggerProfileRevalidation();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao publicar painel");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [supabase]
  );

  const duplicateSection = useCallback(
    async (section: Section, children?: Section[]): Promise<boolean> => {
      setSaving(true);
      setError(null);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Não autenticado");

        // Duplicate parent
        const { data: newParent, error: err } = await supabase
          .from("sections")
          .insert({
            profile_id: user.id,
            parent_id: section.parent_id,
            type: section.type,
            title: `${section.title} (cópia)`,
            subtitle: section.subtitle,
            url: section.url,
            emoji: section.emoji,
            thumbnail_url: section.thumbnail_url,
            store: section.store,
            layout: section.layout,
            config: section.config,
            starts_at: section.starts_at,
            ends_at: section.ends_at,
            sort_order: section.sort_order + 1,
            active: false, // Inactive so user can tweak first
          })
          .select()
          .single();

        if (err || !newParent) throw err ?? new Error("Falha ao duplicar item");

        // Duplicate children if any
        if (children && children.length > 0) {
          const childrenInserts = children.map((c, idx) => ({
            profile_id: user.id,
            parent_id: newParent.id,
            type: c.type,
            title: c.title,
            subtitle: c.subtitle,
            url: c.url,
            emoji: c.emoji,
            thumbnail_url: c.thumbnail_url,
            store: c.store,
            layout: c.layout,
            config: c.config,
            starts_at: c.starts_at,
            ends_at: c.ends_at,
            sort_order: idx,
            active: true,
          }));

          const { error: childErr } = await supabase.from("sections").insert(childrenInserts);
          if (childErr) throw childErr;
        }

        triggerProfileRevalidation();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro ao duplicar");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [supabase]
  );

  return {
    saving,
    error,
    addSection,
    updateSection,
    deleteSection,
    reorderSections,
    toggleActive,
    applyPreset,
    publishPanelWithChildren,
    duplicateSection,
  };
}
