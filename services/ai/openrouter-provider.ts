import {
  AIAnalysisResult,
  AIProvider,
  ReelIdea,
  FacebookPostIdeaInput,
} from "./provider";


// ======================================================
// AI FIELD CLEANING
// ======================================================

function cleanAIField(
  value: unknown,
  fallback: string
): string {
  if (typeof value !== "string") {
    return fallback;
  }

  const cleaned = value.trim();

  if (
    !cleaned ||
    cleaned.toLowerCase() === "string" ||
    cleaned.toLowerCase() === "null" ||
    cleaned.toLowerCase() === "undefined"
  ) {
    return fallback;
  }

  return cleaned;
}


// ======================================================
// UNSAFE / PROMPT LEAK DETECTION
// ======================================================

function isUnsafeGeneratedText(
  value: string
): boolean {
  const text = value.toLowerCase();

  const blockedPhrases = [
    "strict transcript-grounded ai content analyzer",
    "my only source of information",
    "transcript provided below",
    "return only valid json",
    "return exactly these",
    "category rule",
    "tone rule",
    "topic rule",
    "audience rule",
    "caption rule",
    "hashtag rule",
    "cta rule",
    "platform rule",
    "confidence rule",
    "strict grounding rules",
    "factual accuracy rules",
    "megawatch social handle",
    "you are an ai",
    "you are a strict",
    "visual observations",
    "json structure",
  ];

  return blockedPhrases.some((phrase) =>
    text.includes(phrase)
  );
}


// ======================================================
// FINAL AI RESULT VALIDATION
// ======================================================

function validateResult(
  result: Partial<AIAnalysisResult>
): AIAnalysisResult {

  const requiredFields: Array<
    keyof AIAnalysisResult
  > = [
      "category",
      "tone",
      "topic",
      "audience_cues",
      "caption_1",
      "caption_2",
      "caption_3",
      "hashtags",
      "cta",
      "platform_fit",
    ];


  // ----------------------------------------------------
  // 1. Required fields
  // ----------------------------------------------------

  for (const field of requiredFields) {
    if (
      typeof result[field] !== "string" ||
      !result[field]?.trim()
    ) {
      console.warn(
        `⚠️ AI response missing/invalid field: ${field}`
      );
    }
  }


  // ----------------------------------------------------
  // 2. Normalize core fields
  // ----------------------------------------------------

  const category = cleanAIField(
    result.category,
    "General"
  );

  const tone = cleanAIField(
    result.tone,
    "Neutral"
  );

  const topic = cleanAIField(
    result.topic,
    "General"
  );

  const audience_cues = cleanAIField(
    result.audience_cues,
    "General audience"
  );


  // ----------------------------------------------------
  // 3. Normalize captions
  // ----------------------------------------------------

  const rawCaption1 = cleanAIField(
    result.caption_1,
    ""
  );

  const rawCaption2 = cleanAIField(
    result.caption_2,
    ""
  );

  const rawCaption3 = cleanAIField(
    result.caption_3,
    ""
  );


  const caption_1 =
    rawCaption1 &&
      !isUnsafeGeneratedText(rawCaption1)
      ? rawCaption1
      : "Watch this moment.";


  const caption_2 =
    rawCaption2 &&
      !isUnsafeGeneratedText(rawCaption2)
      ? rawCaption2
      : "A moment worth watching.";


  const caption_3 =
    rawCaption3 &&
      !isUnsafeGeneratedText(rawCaption3)
      ? rawCaption3
      : "Stay tuned for more.";


  // ----------------------------------------------------
  // 4. Normalize hashtags
  // ----------------------------------------------------

  const hashtagsFallback = cleanAIField(
    result.hashtags,
    "#content #reels"
  );

  let hashtags = hashtagsFallback
    .replace(/\n/g, " ")
    .trim();

  hashtags = hashtags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .join(" ");


  if (
    !hashtags ||
    isUnsafeGeneratedText(hashtags)
  ) {
    hashtags = "#content #reels";
  }


  // ----------------------------------------------------
  // 5. Normalize CTA
  // ----------------------------------------------------

  const ctaFallback = cleanAIField(
    result.cta,
    "Follow for more"
  );

  let cta = ctaFallback.trim();


  if (isUnsafeGeneratedText(cta)) {
    cta = "Follow for more";
  }


  // Avoid unsupported movie/watch claims.
  cta = cta
    .replace(
      /\bwatch the (full )?movie\b/gi,
      "Learn more"
    )
    .replace(
      /\bwatch now\b/gi,
      "Learn more"
    );



  // ----------------------------------------------------
  // 6. Confidence normalization
  // ----------------------------------------------------
  const rawConfidence = Number(result.confidence);

  let confidence = Number.isFinite(rawConfidence)
    ? Math.max(0, Math.min(100, rawConfidence))
    : 0;

  // Keep confidence conservative when the analysis is generic.
  const hasUsefulCaption =
    typeof result.caption_1 === "string" &&
    result.caption_1.trim().length >= 100 &&
    result.caption_1 !== "Watch this moment.";

  const hasUsefulTopic =
    typeof result.topic === "string" &&
    result.topic.trim().length > 0 &&
    result.topic.trim() !== "General";

  if (!hasUsefulCaption || !hasUsefulTopic) {
    confidence = Math.min(confidence, 40);
  } else {
    confidence = Math.min(confidence, 85);
  }


  // ----------------------------------------------------
  // 7. Conservative confidence
  // ----------------------------------------------------

  if (confidence > 85) {
    confidence = 85;
  }


  // ----------------------------------------------------
  // 8. Platform normalization
  // ----------------------------------------------------

  // We intentionally keep this conservative.
  // The AI does not have reliable platform evidence
  // from title/video/transcript alone.

  const platform_fit = "General";


  // ----------------------------------------------------
  // 9. Return validated result
  // ----------------------------------------------------

  return {
    category,
    tone,
    topic,
    audience_cues,

    caption_1,
    caption_2,
    caption_3,

    hashtags,
    cta,

    platform_fit,

    confidence,
  };
}


// ======================================================
// OPENROUTER API HELPER
// ======================================================

async function requestOpenRouterJSON(
  prompt: string,
  temperature = 0.2
): Promise<Record<string, unknown>> {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not configured."
    );
  }

  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer":
          process.env.NEXT_PUBLIC_APP_URL ||
          "http://localhost:3000",
        "X-Title": "MegaWatch",
      },
      body: JSON.stringify({
        model:
          process.env.OPENROUTER_MODEL ||
          "nvidia/nemotron-3.5-super-vl:free",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        response_format: {
          type: "json_object",
        },
        temperature,
        max_tokens: 8192,
      }),
      signal: AbortSignal.timeout(120000),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();

    throw new Error(
      `OpenRouter request failed (${response.status}): ${errorText.slice(0, 1000)}`
    );
  }

  const data: unknown = await response.json();

  if (
    !data ||
    typeof data !== "object" ||
    !("choices" in data) ||
    !Array.isArray(data.choices) ||
    !data.choices[0] ||
    typeof data.choices[0] !== "object" ||
    !("message" in data.choices[0]) ||
    !data.choices[0].message ||
    typeof data.choices[0].message !== "object" ||
    !("content" in data.choices[0].message)
  ) {
    throw new Error(
      "OpenRouter returned an invalid response structure."
    );
  }

  const content = data.choices[0].message.content;

  let jsonText: string;

  if (typeof content === "string") {
    jsonText = content;
  } else if (Array.isArray(content)) {
    jsonText = content
      .filter(
        (part): part is { type: string; text: string } =>
          !!part &&
          typeof part === "object" &&
          "type" in part &&
          part.type === "text" &&
          "text" in part &&
          typeof part.text === "string"
      )
      .map((part) => part.text)
      .join("\n");
  } else {
    throw new Error(
      "OpenRouter returned empty or unsupported message content."
    );
  }

  if (!jsonText.trim()) {
    throw new Error(
      "OpenRouter returned an empty response."
    );
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error(
      "OpenRouter returned invalid JSON."
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "OpenRouter response must be a JSON object."
    );
  }

  return parsed as Record<string, unknown>;
}


// ======================================================
// OPENROUTER PROVIDER
// ======================================================
export class OpenRouterAIProvider implements AIProvider {


  // ====================================================
  // Facbook and Instagram REEL ideas
  // ====================================================


  async generateReelIdeas(input: {
    topPerformingTopics: string[];
    topPerformingCategories: string[];
    topPerformingTitles: string[];
  }): Promise<ReelIdea[]> {

    const prompt = `
    You are a careful social-media content strategist.

    Use ONLY the topics and categories supplied below.
    They describe patterns in the creator's existing content.
    They do NOT prove anything about movie plots, characters,
    behind-the-scenes production, fan reactions, popularity,
    or audience demand.

    TOP PERFORMING REEL TITLES:
    ${input.topPerformingTitles.join(", ")}

    TOP PERFORMING TOPICS:
    ${input.topPerformingTopics.join(", ")}

    TOP PERFORMING CATEGORIES:
    ${input.topPerformingCategories.join(", ")}

    Generate exactly 3 distinct, practical Reel ideas.

    STRICT RULES:
    1. Use supplied Reel titles as references, not proof of plot,
       characters, scenes, or events.
    2. Never invent plot details, actors, dialogue, or scenes.
    3. Do not rely on memory to describe a movie's plot.
    4. Keep each idea connected to one supplied title.
    5. Avoid generic unrelated ideas.
    6. Do not use placeholders or unsupported claims.
    7. Hooks and captions must not state unverified facts.
    8. Use relevant hashtags and a natural CTA.
    9. Explain the testable creative angle without claiming demand.
    10. Return exactly 3 distinct ideas.

    TITLE MATCHING RULES:
    - Treat each supplied title as a separate content item.
    - Never transfer details between titles.
    - If plot details are unavailable, use a title-based discussion idea.
    - Do not claim an idea describes uploaded footage unless confirmed.

    SOURCE ISOLATION:
    - Generate each idea for exactly ONE supplied title.
    - sourceTitle must match one supplied title.
    - Never combine characters, plots, locations, or hashtags.
    - Do not suggest behind-the-scenes footage unless confirmed.
    - Do not invent scene descriptions or character names.

    FACTUAL ACCURACY:
    - Verify every field against supplied input.
    - Never invent genre, plot, setting, events, or real-life inspiration.
    - Use hashtags based only on supplied title, topics, and categories.
    - Use a neutral CTA such as "Follow for more" when needed.
    - Remove details that cannot be verified.

    Return ONLY valid JSON:
    {
      "ideas": [
        {
          "sourceTitle": "Exact supplied Reel title",
          "title": "Idea title",
          "hook": "Opening hook",
          "caption": "Caption text",
          "hashtags": "#tag1 #tag2 #tag3",
          "cta": "Call to action",
          "reason": "Why this idea is worth testing"
        }
      ]
    }
    `;

    const parsed = await requestOpenRouterJSON(prompt, 0.3);

    console.log("Parsed OpenRouter ideas:", parsed.ideas);


    if (!Array.isArray(parsed.ideas)) {
      throw new Error("Invalid Reel ideas response");
    }


    const normalizeTitle = (title: string) =>
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "")
        .trim();


    const getShortTitle = (title: string) => {
      return title
        .split(/\s[–—]\s|\s\|\s/)[0]
        .trim()
        .split(/\s+is\s+/i)[0]
        .trim()
        .replace(/\s*\(\d{4}\)\s*$/, "")
        .replace(/\s*:\s*\d{4}\b.*$/, "")
        .trim();
    };



    const suppliedTitles = input.topPerformingTitles
      .map((title) => ({
        fullTitle: title.trim(),
        shortTitle: getShortTitle(title),
      }))
      .filter((item) => item.fullTitle.length > 0);

    console.log("Supplied Reel titles:", suppliedTitles);
    console.log(
      "AI source titles:",
      parsed.ideas.map((idea: { sourceTitle?: string }) => idea.sourceTitle)
    );


    const normalizeText = (value: string) =>
      value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

    const containsUnrelatedDuckTerms = (value: string) =>
      /\b(duck|duckling|pond|jamaica|flock|migrantoons)\b/i.test(value);

    const hasPlaceholderLink = (value: string) =>
      /\[(?:link|url|website)\]|example\.com/i.test(value);


    const validIdeas: ReelIdea[] = [];
    const usedTitles = new Set<string>();

    for (const idea of parsed.ideas as unknown[]) {
      if (!idea || typeof idea !== "object") continue;

      const item = idea as Partial<ReelIdea>;

      if (
        typeof item.sourceTitle !== "string" ||
        typeof item.title !== "string" ||
        typeof item.hook !== "string" ||
        typeof item.caption !== "string" ||
        typeof item.hashtags !== "string" ||
        typeof item.cta !== "string" ||
        typeof item.reason !== "string"
      ) {
        continue;
      }

      const aiTitle = normalizeTitle(item.sourceTitle);


      const match = suppliedTitles.find(({ fullTitle, shortTitle }) => {
        const normalizedFull = normalizeTitle(fullTitle);
        const normalizedShort = normalizeTitle(shortTitle);

        // Exact match first
        if (
          aiTitle === normalizedFull ||
          aiTitle === normalizedShort
        ) {
          return true;
        }

        // The AI provider may return multiple titles in one sourceTitle.
        // Match if the AI title begins with a supplied title.
        return (
          aiTitle.startsWith(normalizedShort) &&
          normalizedShort.length >= 4
        );
      });



      if (!match) {
        console.warn("Rejected unknown source title:", item.sourceTitle);
        continue;
      }


      const combinedText = [
        item.title,
        item.hook,
        item.caption,
        item.hashtags,
        item.cta,
        item.reason,
      ].join(" ");

      const sourceText = normalizeText(match.fullTitle);
      const generatedText = normalizeText(combinedText);

      // Reject placeholder links.
      if (hasPlaceholderLink(combinedText)) {
        console.warn("Rejected placeholder link:", item.title);
        continue;
      }

      // Avoid ideas that repeat a source already used.
      const sourceKey = normalizeText(match.fullTitle);

      if (usedTitles.has(sourceKey)) {
        console.warn("Rejected duplicate source:", match.fullTitle);
        continue;
      }

      // If the source is not about ducks, reject Migration-related duck content.
      const isMigrationSource =
        /\bmigration\b/i.test(match.fullTitle);

      if (!isMigrationSource && containsUnrelatedDuckTerms(generatedText)) {
        console.warn("Rejected unrelated duck content:", match.fullTitle);
        continue;
      }


      const hasUnsafeClaim =
        /\b(lesser[- ]known|box office|watch the (full )?movie|watch the trailer|read more|latest updates|[[]link[]]|example\.com)\b/i.test(
          combinedText
        );

      if (hasUnsafeClaim) {
        console.warn("Rejected unsupported claim:", item.title);
        continue;
      }



      validIdeas.push({
        sourceTitle: match.fullTitle,
        title: item.title.trim(),
        hook: item.hook.trim(),
        caption: item.caption.trim(),
        hashtags: item.hashtags.trim(),
        cta: item.cta.trim(),
        reason: item.reason.trim(),
      });

      usedTitles.add(sourceKey);



      if (validIdeas.length === 3) break;
    }

    console.log("Valid OpenRouter ideas:", validIdeas);

    return validIdeas;


  }

  async generateFacebookPostIdeas(
    input: FacebookPostIdeaInput
  ): Promise<ReelIdea[]> {
    const posts = input.topPerformingPosts.slice(0, 3);

    if (posts.length === 0) {
      return [];
    }

    const prompt = `
You are a professional Facebook content strategist.

Use ONLY the Facebook post information supplied below.

SOURCE FACEBOOK POSTS:
${JSON.stringify(posts, null, 2)}

Generate exactly ${posts.length} distinct Facebook post ideas.

RULES:
1. Each idea must use exactly one supplied source post.
2. sourceTitle must match the original post title exactly.
3. Use the supplied message as context when available.
4. Never invent facts, movie plots, people, events or quotes.
5. Do not claim that audiences said or did anything beyond the supplied metrics.
6. Use engagement metrics only as historical context.
7. Do not promise viral reach or guaranteed performance.
8. Create natural Facebook-friendly hooks and captions.
9. Use relevant, concise hashtags.
10. Give each idea a practical reason for testing.
11. Do not create Reel-specific instructions or assume video content.
12. Return valid JSON only.

OUTPUT:
{
  "ideas": [
    {
      "sourceTitle": "Exact source post title",
      "title": "Facebook post idea title",
      "hook": "Opening hook",
      "caption": "Facebook-ready caption",
      "hashtags": "#tag1 #tag2",
      "cta": "Call to action",
      "reason": "Why this idea is worth testing"
    }
  ]
}
`;

    const parsed = await requestOpenRouterJSON(prompt, 0.3);

    if (!Array.isArray(parsed.ideas)) {
      throw new Error(
        "Invalid Facebook ideas response."
      );
    }

    const normalize = (value: string) =>
      value.trim().toLowerCase();

    const validIdeas: ReelIdea[] = [];
    const usedSources = new Set<string>();

    for (const rawIdea of parsed.ideas) {
      if (
        !rawIdea ||
        typeof rawIdea !== "object"
      ) {
        continue;
      }

      const idea = rawIdea as Partial<ReelIdea>;

      if (
        typeof idea.sourceTitle !== "string" ||
        typeof idea.title !== "string" ||
        typeof idea.hook !== "string" ||
        typeof idea.caption !== "string" ||
        typeof idea.hashtags !== "string" ||
        typeof idea.cta !== "string" ||
        typeof idea.reason !== "string"
      ) {
        continue;
      }

      const source = posts.find(
        (post) =>
          normalize(post.title) ===
          normalize(idea.sourceTitle!)
      );

      if (!source) continue;

      const sourceKey = normalize(source.title);

      if (usedSources.has(sourceKey)) continue;

      const fields = [
        idea.title,
        idea.hook,
        idea.caption,
        idea.hashtags,
        idea.cta,
        idea.reason,
      ];

      if (
        fields.some(
          (field) =>
            !field?.trim() ||
            field.length > 2000
        )
      ) {
        continue;
      }

      const combinedText = fields.join(" ");

      if (
        /\[(?:link|url|website)\]|example\.com/i.test(
          combinedText
        )
      ) {
        continue;
      }

      validIdeas.push({
        sourceTitle: source.title,
        title: idea.title.trim(),
        hook: idea.hook.trim(),
        caption: idea.caption.trim(),
        hashtags: idea.hashtags.trim(),
        cta: idea.cta.trim(),
        reason: idea.reason.trim(),
      });

      usedSources.add(sourceKey);

      if (validIdeas.length === posts.length) {
        break;
      }
    }

    return validIdeas;
  }


  // ====================================================
  // TEXT-BASED ANALYSIS
  // ====================================================

  async analyzeText(
    input: {
      title?: string;
      description?: string | null;
      manualText?: string;
    }
  ): Promise<AIAnalysisResult> {
    const title = input.title?.trim() || "";
    const description = input.description?.trim() || "";
    const manualText = input.manualText?.trim() || "";

    if (!title && !description && !manualText) {
      throw new Error(
        "Please provide manual text, a title, or a description."
      );
    }

    const sourceText = [
      title ? `CONTENT TITLE:\n${title}` : "",
      description
        ? `CONTENT DESCRIPTION:\n${description}`
        : "",
      manualText
        ? `USER-PROVIDED TEXT:\n${manualText}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");


    const prompt = `
You are a movie reviewer and Instagram content writer.

MOVIE INFORMATION:
${sourceText}

Generate the following JSON fields:

{
  "category": "Movie category",
  "tone": "Review tone",
  "topic": "Movie title",
  "audience_cues": "Suitable audience",
  "caption_1": "Complete movie review with rating line",
  "caption_2": "Not used",
  "caption_3": "Not used",
  "hashtags": "#MovieName #MovieReview #Cinema",
  "cta": "Follow for more movie content",
  "platform_fit": "Instagram Reels",
  "confidence": 80
}

RULES:

1. Write caption_1 as a short, engaging movie review of approximately
   60-90 words, including the movie title and release year when known.

2. Include the movie's story, important plot details, actors,
   performances, strengths, weaknesses, and overall verdict where relevant.

3. Spoilers are allowed. Actor names and plot details may be revealed.

4. Do not invent an IMDb rating. Use an IMDb rating only when its
   value is provided in the input or verified information available
   to you. Otherwise use exactly:
   Rating: Not verified

5. End caption_1 with a blank line followed by the rating line.
   Example:
   Rating: ⭐⭐⭐☆☆ (3/5)

6. Convert a verified IMDb score out of 10 into a five-star rating
   by dividing by 2 and rounding to the nearest half-star.
   Show the stars and score out of 5.

7. Generate 3-5 relevant hashtags using the movie title and its content.

8. CTA RULES: 
- Generate a natural CTA relevant to the movie review. 
- Vary the CTA between generations. - Do not always use "Follow for more movie content". 
- Choose from suitable styles, such as: - "Would you watch this movie? Tell us below!" 
- "Have you seen it? Share your review!" - "Rate this movie out of 5 in the comments!" 
- "Which performance stood out to you?" - "Save this review for your next movie night." 
- "Follow for more honest movie reviews." - You may create other natural CTAs relevant to the movie. 
- Avoid claiming that the audience has already reacted.

9. CONFIDENCE RULES: 
- Return a number from 0 to 100. 
- Base confidence on the quality, completeness, and consistency of the information provided. 
- Higher confidence requires sufficient supporting information. 
- Lower confidence when the input contains only a title or very few verified details. 
- Do not assign 80 by default. - Do not treat a fluent or detailed review as proof that its facts are correct. 
- Do not claim external verification unless it actually occurred.

10. caption_2 and caption_3 are not needed. Return empty strings for both.

11. Keep the review readable, natural, and ready to publish on Instagram.

12. Return valid JSON only. Do not include Markdown fences or explanations.

TEXT INPUT:
"""
${sourceText}
"""
`.trim();

    const result = await requestOpenRouterJSON(prompt, 0.2);

    return validateResult(result as Partial<AIAnalysisResult>);

  }

  // ====================================================
  // TITLE + DESCRIPTION + MANUAL TEXT ANALYSIS
  // ====================================================

    async analyzeContent(input: {
    title: string;
    description?: string | null;
    manualText?: string;
  }): Promise<AIAnalysisResult> {
    return this.analyzeText(input);
  }
}


