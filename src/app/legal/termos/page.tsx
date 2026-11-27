import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: "Regras de uso do LinkHub para criadores e visitantes.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Termos de uso" activePath="/legal/termos" updatedAt="24/11/2026">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">1. Sobre o LinkHub</h2>
        <p>
          O LinkHub permite que criadores, profissionais e empresas montem uma página pública com links, portfólio, produtos, cupons, vídeos e canais de comunidade. Visitantes podem acessar essas páginas sem criar conta.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">2. Conta e responsabilidades</h2>
        <p>
          Quem cria uma conta deve fornecer informações corretas, proteger suas credenciais e usar o serviço conforme a legislação aplicável. A pessoa responsável pela conta responde pelas ações feitas por ela e por quem autorizar a usar sua sessão.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">3. Elegibilidade 18+</h2>
        <p>
          A criação de conta e perfil no LinkHub é destinada a pessoas com 18 anos ou mais. No cadastro, a pessoa deve declarar que atende a esse requisito. O LinkHub não solicita data de nascimento nem documento para essa declaração e não faz verificação independente de idade. As páginas públicas podem ser visitadas sem conta por pessoas de qualquer idade.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">4. Conteúdo publicado</h2>
        <p>
          O criador mantém responsabilidade pelos textos, imagens, links, ofertas, cupons, vídeos e demais materiais que publica, incluindo direitos autorais, marcas, privacidade e exatidão de preços e condições. O LinkHub exibe o conteúdo conforme a configuração do perfil e não confirma a validade de ofertas nem a segurança de sites externos.
        </p>
        <p>
          Conteúdo publicado em perfil pode ser visto por qualquer pessoa. Não publique dados pessoais ou sensíveis de terceiros sem autorização e base legal. Criadores que divulguem links de afiliados, publicidade ou patrocínios devem informar a relação comercial de forma clara e cumprir as regras aplicáveis.
        </p>
        <p>
          Ao publicar conteúdo, o criador autoriza sua hospedagem, reprodução técnica e exibição na plataforma pelo tempo necessário para prestar o serviço. A titularidade do conteúdo permanece com seu titular.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">5. Uso permitido</h2>
        <p>
          Não use o LinkHub para fraude, phishing, distribuição de malware, violação de direitos, publicidade enganosa, coleta não autorizada de dados ou conteúdo ilícito. O LinkHub poderá restringir conteúdo ou contas em caso de abuso, risco à segurança, ordem legal ou violação destes termos.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">6. Serviços de terceiros</h2>
        <p>
          Links, domínios e vídeos podem encaminhar o visitante a serviços externos, que têm seus próprios termos, cookies e políticas. O carregamento de vídeo incorporado só ocorre após uma ação explícita do visitante. A atividade nesses serviços externos não é controlada pelo LinkHub.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">7. Preços e disponibilidade</h2>
        <p>
          As páginas públicas e os recursos de criação atualmente oferecidos não têm cobrança configurada no produto. Planos pagos, limites ou cobranças futuras só poderão ser aplicados após comunicação clara das condições e aceite correspondente. O LinkHub pode passar por manutenção, mudanças ou indisponibilidade temporária.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">8. Encerramento e exclusão</h2>
        <p>
          A pessoa pode baixar seus dados em JSON antes de solicitar a exclusão permanente no painel. A exclusão apaga a conta, o perfil público, as publicações, as métricas associadas, os arquivos de avatar e a associação de domínio próprio. Ela é irreversível e os dados apagados não poderão ser recuperados. Registros técnicos e cópias de segurança de fornecedores podem seguir prazos próprios.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">9. Privacidade e contato</h2>
        <p>
          O tratamento de dados é descrito na <Link className="text-emerald-300 underline" href="/legal/privacidade">Política de privacidade</Link> e o uso de cookies na <Link className="text-emerald-300 underline" href="/legal/cookies">Política de cookies</Link>. Dúvidas ou solicitações: contato@cadencecode.com.br.
        </p>
      </section>
    </LegalPage>
  );
}
