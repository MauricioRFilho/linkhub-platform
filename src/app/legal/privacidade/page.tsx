import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como o LinkHub trata dados de conta, conteúdo público, analytics e cookies.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Política de privacidade" activePath="/legal/privacidade" updatedAt="24/11/2026">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">1. Responsável e contato</h2>
        <p>
          O LinkHub é operado sob a marca Cadence Code. A identificação cadastral e os dados pessoais ou sensíveis do responsável não são divulgados nesta página. Para assuntos de privacidade e exercício de direitos, escreva para{" "}
          <a className="text-emerald-300 underline" href="mailto:contato@cadencecode.com.br">contato@cadencecode.com.br</a>.
        </p>
        <p>
          A natureza jurídica e a identificação formal do controlador não foram informadas para publicação. Este documento identifica a marca e o canal de contato fornecidos pelo responsável.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">2. Dados tratados</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Conta e autenticação: e-mail, identificador da conta e dados técnicos necessários para login e sessão.</li>
          <li>Declaração de elegibilidade: identificador da conta, versão do texto e horário da autodeclaração de que a pessoa tem 18 anos ou mais. Não solicitamos data de nascimento nem documento para essa finalidade.</li>
          <li>Perfil e conteúdo: nome de exibição, nome de usuário, biografia, avatar, redes sociais, links, produtos, cupons, vídeos, tema e domínio próprio que a pessoa configurar.</li>
          <li>Analytics: identificador do bloco e do perfil, tipo de interação (clique ou cópia), origem do site de referência, classe ampla de dispositivo e horário.</li>
          <li>Segurança e operação: endereço IP e outros dados técnicos podem ser processados transitoriamente pelo serviço de hospedagem, pela rede de distribuição e pelo controle de requisições. O IP não é gravado na tabela de eventos de analytics do LinkHub.</li>
        </ul>
        <p>
          O LinkHub não solicita dados pessoais sensíveis para as funções descritas. Criadores devem evitar publicar dados pessoais ou sensíveis de terceiros sem autorização e fundamento legal.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">3. Finalidades e bases legais</h2>
        <p>
          Usamos os dados para criar e manter contas e páginas, exibir conteúdo escolhido pelo criador, oferecer métricas de interação, proteger a plataforma contra abuso e cumprir obrigações legais. A execução do serviço e o cumprimento de obrigações legais podem fundamentar os tratamentos correspondentes. O uso de legítimo interesse para segurança e métricas limitadas depende de avaliação adequada do caso concreto. Não há uso de cookies próprios de publicidade ou analytics no código revisado.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">4. Conteúdo público e analytics</h2>
        <p>
          Páginas, perfis, links, biografias e blocos publicados por criadores podem ser acessados por qualquer pessoa e indexados por buscadores. Publique somente informações que deseja tornar públicas. O criador pode editar ou remover o conteúdo pelo painel.
        </p>
        <p>
          Os eventos de analytics não incluem IP nem identificador persistente do visitante. Eles permanecem associados ao bloco e ao perfil do criador para apresentar os totais no painel; por isso, não descrevemos essas métricas como anonimização absoluta.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">5. Compartilhamento e provedores</h2>
        <p>
          O serviço utiliza Supabase para banco de dados, autenticação e armazenamento; Vercel para hospedagem e entrega do site; Google quando o login OAuth é utilizado; e YouTube ou TikTok quando a pessoa escolhe carregar um vídeo incorporado. Esses provedores recebem os dados técnicos necessários para suas funções e podem tratá-los conforme seus próprios termos.
        </p>
        <p>
          A região atual do projeto Supabase: <strong>não sei</strong>. A configuração do repositório direciona as Vercel Functions para São Paulo (gru1) nas próximas implantações, mas a região da implantação atualmente ativa: <strong>não sei</strong>. A CDN da Vercel e recursos de terceiros podem operar globalmente. Não afirmamos que todo o tratamento ocorre no Brasil.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">6. Retenção e exclusão</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Conta e conteúdo: enquanto a conta estiver ativa. A pessoa pode baixar um arquivo JSON e solicitar a exclusão permanente em “Conta e dados” no painel. A ação remove a conta, o perfil, as publicações, as métricas associadas, os arquivos de avatar e a associação do domínio; não há recuperação.</li>
          <li>Analytics: meta de retenção de 12 meses, com expurgo diário programado. A rotina requer implantação e configuração do segredo CRON_SECRET no Vercel; até a execução ser confirmada em produção, o prazo efetivo: <strong>não sei</strong>. Eventos ligados a uma conta também são removidos quando ela é excluída.</li>
          <li>Logs, backups e registros mantidos pelos provedores: <strong>não sei</strong>; esses prazos dependem das configurações e dos contratos de cada fornecedor.</li>
        </ul>
        <p>
          A exclusão no painel é irreversível. Cópias de segurança e registros técnicos mantidos por fornecedores podem seguir prazos próprios, que não controlamos e que ainda não foram confirmados. Solicitações de privacidade que não possam ser feitas no painel podem ser enviadas por e-mail.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">7. Direitos e solicitações</h2>
        <p>
          A pessoa titular pode solicitar confirmação e acesso, correção, informação sobre compartilhamentos, anonimização, bloqueio ou eliminação nos casos previstos em lei, portabilidade quando aplicável e revisão de decisões automatizadas quando houver. Envie a solicitação para contato@cadencecode.com.br; poderemos pedir dados mínimos para confirmar a titularidade da conta.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">8. Crianças e adolescentes</h2>
        <p>
          A criação de conta e perfil é destinada somente a pessoas com 18 anos ou mais e exige autodeclaração no cadastro. Não coletamos data de nascimento nem documento e não verificamos a idade por outro meio. As páginas públicas não exigem login e podem ser acessadas por visitantes de qualquer idade. Criadores devem evitar publicar dados pessoais ou sensíveis de crianças e adolescentes sem fundamento legal; pais ou responsáveis podem pedir revisão ou remoção de conteúdo pelo canal de privacidade.
        </p>
        <p>
          A incidência das obrigações específicas do Estatuto Digital da Criança e do Adolescente (Lei nº 15.211/2025) sobre a operação do LinkHub depende de avaliação do serviço e de seus públicos. Esta página não declara conformidade integral com essa lei.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">9. Atualizações</h2>
        <p>
          Esta política poderá ser atualizada quando o serviço ou seus tratamentos mudarem. Alterações relevantes serão refletidas nesta página com a data de atualização.
        </p>
      </section>
    </LegalPage>
  );
}
