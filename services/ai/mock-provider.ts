import {
  AIAnalysisResult,
  AIProvider,
  ReelIdea,
  ReelIdeaProvider,
  FacebookPostIdeaInput,
} from "./provider";

export class MockAIProvider
  implements AIProvider, ReelIdeaProvider {
  async analyzeContent(input: {
    title: string;
  }): Promise<AIAnalysisResult> {
    return {
      category: "Entertainment",
      tone: "Emotional",
      topic: "Movie Scene",
      audience_cues:
        "Fans of emotional movie clips",

      caption_1:
        "Some stories stay forever ❤️",

      caption_2:
        "This scene hits different 🎬",

      caption_3:
        "A moment worth watching again.",

      hashtags:
        "#viral #reels #movies",

      cta:
        "Follow for more",

      platform_fit:
        "Instagram Reels",

      confidence: 92,
    };
  }


  async generateReelIdeas(input: {
    topPerformingTopics: string[];
    topPerformingCategories: string[];
    topPerformingTitles: string[];
  }): Promise<ReelIdea[]> {
    const topic =
      input.topPerformingTopics[0] || "Entertainment";

    const category =
      input.topPerformingCategories[0] || "General";

    const sourceTitles = input.topPerformingTitles
      .map((title) => title.trim())
      .filter(Boolean);

    const titles =
      sourceTitles.length > 0
        ? sourceTitles.slice(0, 3)
        : ["General Entertainment"];

    return titles.map((sourceTitle, index) => {
      const formats = [
        {
          title: `A fresh take on ${sourceTitle}`,
          hook: `What makes "${sourceTitle}" worth discussing?`,
          caption: `Share your perspective on ${sourceTitle}.`,
          cta: "Share your thoughts",
          reason: "A discussion-based format is a testable way to encourage audience responses.",
        },
        {
          title: `${sourceTitle}: A closer look`,
          hook: `Let's take a closer look at ${sourceTitle}.`,
          caption: `What stands out to you about ${sourceTitle}?`,
          cta: "Comment below",
          reason: "An open-ended question gives viewers a clear way to join the discussion.",
        },
        {
          title: `Your take on ${sourceTitle}`,
          hook: `What's your take on ${sourceTitle}?`,
          caption: `Join the conversation about ${sourceTitle}.`,
          cta: "Follow for more",
          reason: "A simple discussion format provides another angle to test.",
        },
      ];

      const format = formats[index % formats.length];

      return {
        sourceTitle,
        ...format,
        hashtags: `#${category.replace(/[^a-z0-9]/gi, "")} #Reels #ContentIdeas`,
      };
    });
  }

  async generateFacebookPostIdeas(
    input: FacebookPostIdeaInput
  ): Promise<ReelIdea[]> {
    const posts = input.topPerformingPosts.slice(0, 3);

    if (posts.length === 0) {
      return [];
    }

    const formats = [
      {
        title: "Start a conversation",
        hook: "What's your perspective on this?",
        cta: "Share your thoughts in the comments",
        reason: "A discussion-based format is worth testing for meaningful engagement.",
      },
      {
        title: "Explore another angle",
        hook: "There's another way to look at this.",
        cta: "Tell us what you think",
        reason: "Presenting a topic from another angle creates a new content variation to test.",
      },
      {
        title: "Ask your community",
        hook: "We want to hear your opinion.",
        cta: "Join the conversation",
        reason: "An open question gives followers a clear opportunity to participate.",
      },
    ];

    return posts.map((post, index) => {
      const format = formats[index % formats.length];

      return {
        sourceTitle: post.title,
        title: `${format.title}: ${post.title}`,
        hook: format.hook,
        caption: post.message
          ? `Let's continue the conversation about ${post.title}. What stands out to you?`
          : `Let's talk about ${post.title}. What is your perspective?`,
        hashtags: "#Facebook #ContentIdeas #Community",
        cta: format.cta,
        reason: `${format.reason} The source post recorded ${post.totalEngagement} interactions.`,
      };
    });
  }


}