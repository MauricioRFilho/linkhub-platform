import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Política de cookies",
  description: "Informações sobre cookies de sessão e conteúdo de terceiros no LinkHub.",
};

export default function CookiesPage() {
  return (
    <LegalPage title="Política de cookies" activePath="/legal/cookies" updatedAt="08/12/2026">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">1. O que são cookies</h2>
        <p>
          Cookies são pequenos arquivos armazenados pelo navegador. O LinkHub usa cookies técnicos de sessão para autenticar criadores e manter o acesso ao painel. Eles são necessários para login e continuidade da sessão.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">2. Cookies usados pelo LinkHub</h2>
        <p>
          A sessão é mantida pelo Supabase Auth. O código define path=/, SameSite=Lax e Secure em produção. Os nomes e prazos de validade atualmente configurados no projeto: não sei. Se os cookies de sessão forem bloqueados, login e renovação da sessão podem não funcionar.
        </p>
        <p>
          O código revisado não cria cookies próprios de analytics, publicidade ou fingerprinting. Exibimos um aviso informativo sobre cookies essenciais e guardamos apenas a confirmação de leitura no armazenamento local do navegador (<code>localStorage</code>, chave <code>linkhub_cookie_notice_v1</code>).
        </p>
        <p>
          O cookie técnico de sessão é usado para autenticar a conta e manter o painel acessível. O carregamento de um vídeo externo depende de uma ação explícita; essa escolha vale para aquele carregamento e não é gravada como preferência em cookie.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">3. Vídeos de terceiros</h2>
        <p>
          Vídeos do YouTube ou TikTok ficam bloqueados até o visitante escolher carregá-los. Depois dessa escolha, o provedor pode receber dados técnicos da conexão e usar seus próprios cookies, conforme as políticas dele. É possível assistir ao vídeo diretamente no site do provedor sem carregar o iframe no LinkHub.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">4. Como gerenciar cookies</h2>
        <p>
          O navegador permite bloquear ou apagar cookies. O bloqueio dos cookies de sessão pode impedir o acesso à conta; cookies de terceiros podem ser gerenciados nas configurações do navegador. Se o LinkHub adicionar cookies não essenciais no futuro, atualizará esta política e solicitará a escolha adequada antes do armazenamento, quando exigido.
        </p>
      </section>

      <p>
        Para dúvidas sobre cookies e dados pessoais, escreva para <a className="text-emerald-300 underline" href="mailto:contato@cadencecode.com.br">contato@cadencecode.com.br</a>.
      </p>
    </LegalPage>
  );
}
