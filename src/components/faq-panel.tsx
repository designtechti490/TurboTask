const QUESTIONS = [
  {
    question: "Para quem é esse app?",
    answer:
      "Para quem quer organizar suas tarefas e projetos de forma simples e eficiente. Pode ser usado tanto para empresas, como para pessoas comuns que querem organizar suas tarefas pessoais.",
  },
  {
    question: "Como crio um workspace?",
    answer:
      "No menu lateral, abra o seletor de workspace e clique em “Criar workspace”.",
  },
  {
    question: "Como funciona o Pomodoro?",
    answer:
      "São ciclos de 25 minutos de foco com pausas de 5 minutos, e periodicamente uma pausa longa de 10 minutos.",
  },
  {
    question: "O que posso anexar a uma tarefa?",
    answer: "Imagens PNG, JPG ou WebP de até 5 MB e documentos de até 10 MB.",
  },
  {
    question: "Não vejo uma tarefa criada no celular. O que faço?",
    answer:
      "Recarregue a página e confira se você está no mesmo workspace e na mesma conta.",
  },
];

export function FaqPanel() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-3">
      <h1 className="text-2xl font-bold">Perguntas frequentes</h1>
      {QUESTIONS.map(({ question, answer }) => (
        <details
          key={question}
          className="rounded-xl border border-white/10 bg-blue-950/60 p-4"
        >
          <summary className="cursor-pointer font-semibold">{question}</summary>
          <p className="mt-2 text-sm text-white/70">{answer}</p>
        </details>
      ))}
    </div>
  );
}
