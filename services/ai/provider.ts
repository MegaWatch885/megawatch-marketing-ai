
export type AIAnalysisResult = {
  category: string;
  tone: string;
  topic: string;
  audience_cues: string;
  caption_1: string;
  caption_2: string;
  caption_3: string;
  hashtags: string;
  cta: string;
  platform_fit: string;
  confidence: number;
};

export type ReelIdea = {
  sourceTitle: string;
  title: string;
  hook: string;
  caption: string;
  hashtags: string;
  cta: string;
  reason: string;
};

export interface ReelIdeaProvider {
  generateReelIdeas(input: {
    topPerformingTopics: string[];
    topPerformingCategories: string[];
    topPerformingTitles: string[];
  }): Promise<ReelIdea[]>;
}

export type FacebookPostIdeaInput = {
  topPerformingPosts: Array<{
    title: string;
    message: string;
    likes: number;
    comments: number;
    shares: number;
    totalEngagement: number;
  }>;
};

export interface FacebookPostIdeaProvider {
  generateFacebookPostIdeas(
    input: FacebookPostIdeaInput
  ): Promise<ReelIdea[]>;
}

export interface AIProvider
  extends ReelIdeaProvider, FacebookPostIdeaProvider {
  analyzeContent(input: {
    title: string;
    description?: string | null;
    manualText?: string;
  }): Promise<AIAnalysisResult>;
}
