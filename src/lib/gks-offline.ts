import officialExtracts from "../../assets/gks/official-extracts.json";

type ChatMessage = { role: "user" | "assistant"; content: string };
type OfficialExtract = { url: string; title: string | null; raw_content: string };

const sources = officialExtracts as OfficialExtract[];
const stopWords = new Set([
  "about", "after", "again", "also", "and", "are", "because", "before", "being", "can", "could", "does", "for", "from", "have", "help", "how", "into", "just", "like", "more", "need", "not", "please", "should", "that", "the", "their", "them", "there", "these", "they", "this", "through", "what", "when", "where", "which", "who", "with", "would", "you", "your",
]);

const getSearchTerms = (question: string) => {
  const words: string[] = question.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const terms = new Set<string>(words.filter((term) => term.length > 2 && !stopWords.has(term)));

  if ([...terms].some((term) => ["gpa", "grade", "grades", "academic"].includes(term))) {
    ["academic", "performance", "grade", "grades", "cgpa", "score", "percent"].forEach((term) => terms.add(term));
  }
  if ([...terms].some((term) => ["document", "documents", "paper", "apostille", "transcript"].includes(term))) {
    ["application", "guideline", "required", "transcript", "certification", "apostille"].forEach((term) => terms.add(term));
  }
  if ([...terms].some((term) => ["deadline", "deadlines", "date", "dates", "schedule"].includes(term))) {
    ["deadline", "schedule", "guideline", "application"].forEach((term) => terms.add(term));
  }
  if (terms.has("track")) ["embassy", "university"].forEach((term) => terms.add(term));
  if (terms.has("nationality")) terms.add("citizenship");

  return terms;
};

const cleanExcerpt = (text: string) => text
  .replace(/\[\.\.\.\]/g, " ")
  .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
  .replace(/[#>*`|]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const findRelevantExcerpts = (question: string) => {
  const terms = getSearchTerms(question);
  if (terms.size === 0) return [];

  return sources.flatMap((source) => source.raw_content
    .split(/\n{2,}|(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map(cleanExcerpt)
    .filter((excerpt) => excerpt.length >= 45)
    .map((excerpt) => {
      const words = new Set(excerpt.toLowerCase().match(/[a-z0-9]+/g) ?? []);
      const score = [...terms].reduce((total, term) => total + (words.has(term) ? 1 : 0), 0);
      return { source, excerpt, score };
    })
    .filter((item) => item.score > 0))
    .sort((first, second) => second.score - first.score || first.excerpt.length - second.excerpt.length)
    .filter((item, index, matches) => matches.findIndex((candidate) => candidate.excerpt === item.excerpt) === index)
    .slice(0, 3);
};

export const getOfflineGksAnswer = (messages: ChatMessage[]) => {
  const question = messages[messages.length - 1]?.content ?? "";
  const previousAnswer = [...messages.slice(0, -1)].reverse().find((message) => message.role === "assistant")?.content ?? "";

  if (/^(how is that|how so|what do you mean|explain|why|can you explain)[?.! ]*$/i.test(question.trim()) && previousAnswer) {
    return `Embassy Track applications go through the Korean diplomatic mission, while University Track applications go directly to a designated university. The current guideline controls the exact process. Source: ${sources[0].url}`;
  }

  const excerpts = findRelevantExcerpts(question);
  if (excerpts.length > 0) {
    const matches = excerpts.map(({ source, excerpt }) => {
      const shortExcerpt = excerpt.length > 520 ? `${excerpt.slice(0, 517).replace(/\s+\S*$/, "")}...` : excerpt;
      return `- ${shortExcerpt}\n  Source: ${source.title || "Study in Korea official source"} (${source.url})`;
    });
    return `I could not reach the live AI service, so this answer uses matching passages from the local official GKS source library. Confirm changing details in the current notice.\n\n${matches.join("\n\n")}`;
  }

  return `I could not find a direct match in the saved official extracts. The local library covers the 2026 GKS-G notice, 2027 GKS-U notice, official scholarship overview, and application user guides. Check the current NIIED guideline for exact eligibility, deadlines, quotas, university lists, and document rules.\n\nOfficial source register: https://www.studyinkorea.go.kr/ko/plan/gksNoticeRead.do?bbsId=BBSMSTR_000000000461&nttId=4420`;
};