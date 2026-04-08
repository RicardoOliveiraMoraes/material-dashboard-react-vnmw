"""
SaaS Onboarding Analysis Service using Anthropic Claude API.
Evaluates transcriptions of onboarding sessions against industry best practices.
"""

import os
import json
import logging
from anthropic import AsyncAnthropic
from models.schemas import OnboardingAnalysis, OnboardingScore

logger = logging.getLogger(__name__)

client = AsyncAnthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))

SYSTEM_PROMPT = """Você é um especialista em Customer Success e onboarding de ferramentas SaaS com mais de 10 anos de experiência.
Sua especialidade é avaliar sessões de onboarding e fornecer feedback baseado nas melhores práticas da indústria.

Você conhece profundamente frameworks como:
- Customer Success Management (CSM)
- Jobs-to-be-Done (JTBD)
- Product-Led Growth (PLG)
- Metodologia SPIN Selling adaptada para CS
- Frameworks de onboarding como os da Lincoln Murphy, Gainsight e Totango

Ao analisar uma sessão de onboarding, avalie com base em critérios objetivos e forneça feedback construtivo e acionável."""

ANALYSIS_PROMPT_TEMPLATE = """Analise a seguinte transcrição de uma sessão de onboarding de uma ferramenta SaaS realizada por um especialista para um novo cliente.

TRANSCRIÇÃO:
{transcript}

---

Realize uma análise completa e detalhada avaliando os 10 critérios abaixo. Para cada critério, atribua uma nota de 0 a 10, justifique a nota e forneça recomendações específicas de melhoria.

CRITÉRIOS DE AVALIAÇÃO:

1. **Boas-vindas e Apresentação** (boas_vindas_e_apresentacao)
   - O especialista se apresentou de forma profissional e clara?
   - Foi estabelecido rapport com o cliente?
   - A agenda/pauta da sessão foi apresentada?
   - As expectativas foram alinhadas desde o início?

2. **Alinhamento de Objetivos** (alinhamento_de_objetivos)
   - Os objetivos de negócio do cliente foram explorados?
   - Foram identificados os casos de uso prioritários?
   - Foram definidas métricas de sucesso claras?
   - O especialista demonstrou entender o contexto do cliente?

3. **Demonstração de Funcionalidades** (demonstracao_de_funcionalidades)
   - As funcionalidades foram demonstradas de forma clara e sequencial?
   - Foi priorizado o valor imediato (quick wins)?
   - A demonstração foi adaptada ao caso de uso do cliente?
   - Foram apresentadas as funcionalidades mais relevantes para o perfil do cliente?

4. **Personalização para o Cliente** (personalizacao_para_o_cliente)
   - O conteúdo foi personalizado para o setor/perfil do cliente?
   - Foram usados exemplos relevantes para o negócio do cliente?
   - O ritmo foi adequado ao nível técnico do participante?

5. **Engajamento e Participação** (engajamento_e_participacao)
   - O especialista incentivou perguntas e participação ativa?
   - Foram feitas perguntas abertas ao cliente?
   - Houve momentos de prática hands-on?
   - O cliente demonstrou entendimento ao longo da sessão?

6. **Clareza e Didática** (clareza_e_didatica)
   - O especialista explicou conceitos de forma simples e clara?
   - Foram evitados jargões técnicos desnecessários?
   - Analogias e exemplos foram usados para facilitar o entendimento?
   - A linguagem foi adequada ao público?

7. **Próximos Passos** (proximos_passos)
   - Foram definidos próximos passos concretos ao final da sessão?
   - As responsabilidades foram claramente atribuídas (quem faz o quê)?
   - Foram estabelecidos prazos para as ações?
   - Foi agendada uma sessão de acompanhamento?

8. **Documentação e Recursos** (documentacao_e_recursos)
   - Foram compartilhados materiais de apoio?
   - O cliente foi direcionado à documentação oficial?
   - Foram apresentados canais de suporte?
   - Existe um plano de capacitação para o restante da equipe?

9. **Gestão do Tempo** (gestao_do_tempo)
   - O tempo da sessão foi bem gerenciado?
   - Os tópicos foram cobertos de forma proporcional à sua importância?
   - A sessão terminou no horário previsto?
   - O ritmo foi adequado (nem muito rápido nem muito lento)?

10. **Plano de Sucesso** (plano_de_sucesso)
    - Foi discutida uma visão de longo prazo para o uso da ferramenta?
    - Foram identificados marcos de adoção (milestones)?
    - Existe clareza sobre como o cliente medirá o ROI?
    - Foi estabelecida uma parceria de Customer Success contínua?

---

Responda EXCLUSIVAMENTE em formato JSON válido com a seguinte estrutura (sem markdown, sem texto antes ou depois do JSON):

{{
  "overall_score": <número de 0 a 100>,
  "summary": "<resumo executivo da sessão em 2-3 parágrafos>",
  "boas_vindas_e_apresentacao": {{
    "score": <0-10>,
    "justification": "<justificativa detalhada>",
    "recommendations": ["<recomendação 1>", "<recomendação 2>", ...]
  }},
  "alinhamento_de_objetivos": {{
    "score": <0-10>,
    "justification": "<justificativa detalhada>",
    "recommendations": ["<recomendação 1>", "<recomendação 2>", ...]
  }},
  "demonstracao_de_funcionalidades": {{
    "score": <0-10>,
    "justification": "<justificativa detalhada>",
    "recommendations": ["<recomendação 1>", "<recomendação 2>", ...]
  }},
  "personalizacao_para_o_cliente": {{
    "score": <0-10>,
    "justification": "<justificativa detalhada>",
    "recommendations": ["<recomendação 1>", "<recomendação 2>", ...]
  }},
  "engajamento_e_participacao": {{
    "score": <0-10>,
    "justification": "<justificativa detalhada>",
    "recommendations": ["<recomendação 1>", "<recomendação 2>", ...]
  }},
  "clareza_e_didatica": {{
    "score": <0-10>,
    "justification": "<justificativa detalhada>",
    "recommendations": ["<recomendação 1>", "<recomendação 2>", ...]
  }},
  "proximos_passos": {{
    "score": <0-10>,
    "justification": "<justificativa detalhada>",
    "recommendations": ["<recomendação 1>", "<recomendação 2>", ...]
  }},
  "documentacao_e_recursos": {{
    "score": <0-10>,
    "justification": "<justificativa detalhada>",
    "recommendations": ["<recomendação 1>", "<recomendação 2>", ...]
  }},
  "gestao_do_tempo": {{
    "score": <0-10>,
    "justification": "<justificativa detalhada>",
    "recommendations": ["<recomendação 1>", "<recomendação 2>", ...]
  }},
  "plano_de_sucesso": {{
    "score": <0-10>,
    "justification": "<justificativa detalhada>",
    "recommendations": ["<recomendação 1>", "<recomendação 2>", ...]
  }},
  "pontos_fortes": ["<ponto forte 1>", "<ponto forte 2>", "<ponto forte 3>", ...],
  "areas_de_melhoria": ["<área 1>", "<área 2>", "<área 3>", ...],
  "acoes_recomendadas": [
    "<ação prioritária e concreta 1>",
    "<ação prioritária e concreta 2>",
    "<ação prioritária e concreta 3>",
    ...
  ]
}}"""


async def analyze_onboarding_session(
    transcript: str,
    progress_callback=None
) -> OnboardingAnalysis:
    """
    Analyze a SaaS onboarding session transcript using Claude.

    Args:
        transcript: Full transcription text of the session
        progress_callback: Optional async callback(progress: int, message: str)

    Returns:
        OnboardingAnalysis with detailed scores and recommendations
    """
    if progress_callback:
        await progress_callback(75, "Analisando sessão de onboarding com IA...")

    prompt = ANALYSIS_PROMPT_TEMPLATE.format(transcript=transcript)

    logger.info(f"Sending transcript ({len(transcript)} chars) to Claude for analysis")

    message = await client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=8192,
        system=SYSTEM_PROMPT,
        messages=[
            {"role": "user", "content": prompt}
        ]
    )

    response_text = message.content[0].text.strip()

    # Clean up any potential markdown code block wrapping
    if response_text.startswith("```"):
        lines = response_text.split("\n")
        response_text = "\n".join(lines[1:-1])

    logger.info("Claude analysis received, parsing JSON response")

    try:
        data = json.loads(response_text)
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse Claude response as JSON: {e}")
        logger.error(f"Response was: {response_text[:500]}")
        raise ValueError(f"Claude returned invalid JSON: {e}")

    def parse_score(d: dict) -> OnboardingScore:
        return OnboardingScore(
            score=d["score"],
            justification=d["justification"],
            recommendations=d.get("recommendations", [])
        )

    analysis = OnboardingAnalysis(
        overall_score=data["overall_score"],
        summary=data["summary"],
        boas_vindas_e_apresentacao=parse_score(data["boas_vindas_e_apresentacao"]),
        alinhamento_de_objetivos=parse_score(data["alinhamento_de_objetivos"]),
        demonstracao_de_funcionalidades=parse_score(data["demonstracao_de_funcionalidades"]),
        personalizacao_para_o_cliente=parse_score(data["personalizacao_para_o_cliente"]),
        engajamento_e_participacao=parse_score(data["engajamento_e_participacao"]),
        clareza_e_didatica=parse_score(data["clareza_e_didatica"]),
        proximos_passos=parse_score(data["proximos_passos"]),
        documentacao_e_recursos=parse_score(data["documentacao_e_recursos"]),
        gestao_do_tempo=parse_score(data["gestao_do_tempo"]),
        plano_de_sucesso=parse_score(data["plano_de_sucesso"]),
        pontos_fortes=data.get("pontos_fortes", []),
        areas_de_melhoria=data.get("areas_de_melhoria", []),
        acoes_recomendadas=data.get("acoes_recomendadas", [])
    )

    if progress_callback:
        await progress_callback(95, "Análise concluída!")

    logger.info(f"Analysis complete. Overall score: {analysis.overall_score}/100")
    return analysis
