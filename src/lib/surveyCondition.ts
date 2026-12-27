// アンケートの条件つきの質問（「質問1で○○と答えた人だけに出す」）。サーバー・クライアントどちらからも使える。

/** 質問を作る画面での条件。前にある「1つ選ぶ」質問の番号と、その選択肢の番号（どちらも0から） */
export type ShowIf = { question: number; option: number };

type ConditionalQuestion = { id: string; showIfOptionId: string | null };

/** お子さんの回答欄の名前の先頭に付ける文字（本人の回答欄には付けない） */
export const childFieldPrefix = (childId: string) => `c_${childId}_`;

/**
 * その人に出す質問だけを、順番どおりに返す。selected は、質問ごとに選んだ選択肢のID。
 * 出ていない質問の答えは数えない（質問1→2→3とつながっているとき、2が消えたら3も消える）
 */
export function visibleQuestions<Q extends ConditionalQuestion>(questions: Q[], selected: (questionId: string) => string[]): Q[] {
  const chosen = new Set<string>();
  return questions.filter((q) => {
    if (q.showIfOptionId && !chosen.has(q.showIfOptionId)) return false;
    for (const id of selected(q.id)) chosen.add(id);
    return true;
  });
}

/** 「Q1で「参加する」と答えた人だけ」。条件が無い質問は null */
export function conditionLabel(
  question: ConditionalQuestion,
  questions: { options: { id: string; label: string }[] }[]
): string | null {
  if (!question.showIfOptionId) return null;
  for (let i = 0; i < questions.length; i++) {
    const option = questions[i].options.find((o) => o.id === question.showIfOptionId);
    if (option) return `Q${i + 1}で「${option.label}」と答えた人だけ`;
  }
  return null;
}
