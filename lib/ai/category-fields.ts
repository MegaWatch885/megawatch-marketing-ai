
export type CategoryFieldType =
  | "text"
  | "textarea"
  | "number"
  | "url"
  | "select";

export interface CategoryFieldOption {
  label: string;
  value: string;
}

export interface CategoryField {
  key: string;
  label: string;
  type: CategoryFieldType;
  placeholder?: string;
  required?: boolean;
  options?: CategoryFieldOption[];
  helpText?: string;
}

export interface CategoryConfig {
  label: string;
  description: string;
  fields: CategoryField[];
}

const categoryConfigs: Record<string, CategoryConfig> = {
  movie_clips: {
    label: "Movie Clips",
    description: "Movie information and scene details",
    fields: [
      {
        key: "movie_name",
        label: "Movie Name",
        type: "text",
        placeholder: "e.g. Avengers: Endgame",
        required: true,
      },
      {
        key: "release_year",
        label: "Release Year",
        type: "number",
        placeholder: "e.g. 2019",
      },
      {
        key: "movie_language",
        label: "Movie Language",
        type: "text",
        placeholder: "e.g. English, Hindi",
      },
      {
        key: "actors",
        label: "Actor / Actress",
        type: "text",
        placeholder: "e.g. Robert Downey Jr.",
      },
      {
        key: "director",
        label: "Director",
        type: "text",
        placeholder: "Enter director name",
      },
      {
        key: "genre",
        label: "Genre",
        type: "text",
        placeholder: "e.g. Action, Sci-Fi",
      },
      {
        key: "scene_description",
        label: "Scene Description",
        type: "textarea",
        placeholder: "Describe the scene shown in this reel",
      },
    ],
  },

  game_clips: {
    label: "Gaming Clips",
    description: "Game details and gameplay information",
    fields: [
      {
        key: "game_name",
        label: "Game Name",
        type: "text",
        placeholder: "e.g. GTA V, PUBG, Valorant",
        required: true,
      },
      {
        key: "game_mode",
        label: "Game Mode",
        type: "text",
        placeholder: "e.g. Battle Royale, Ranked, Story Mode",
      },
      {
        key: "character_hero",
        label: "Character / Hero",
        type: "text",
        placeholder: "Enter character or hero name",
      },
      {
        key: "gaming_platform",
        label: "Gaming Platform",
        type: "select",
        options: [
          { label: "PC", value: "pc" },
          { label: "PlayStation", value: "playstation" },
          { label: "Xbox", value: "xbox" },
          { label: "Mobile", value: "mobile" },
          { label: "Nintendo", value: "nintendo" },
          { label: "Other", value: "other" },
        ],
      },
      {
        key: "gameplay_type",
        label: "Gameplay Type",
        type: "select",
        options: [
          { label: "Funny Moment", value: "funny" },
          { label: "Highlights", value: "highlights" },
          { label: "Tips & Tricks", value: "tips" },
          { label: "Walkthrough", value: "walkthrough" },
          { label: "Competition / Esports", value: "esports" },
          { label: "Achievement", value: "achievement" },
          { label: "Other", value: "other" },
        ],
      },
      {
        key: "special_moment",
        label: "Special Moment",
        type: "textarea",
        placeholder: "Describe the important gameplay moment",
      },
    ],
  },

  products: {
    label: "Products",
    description: "Product information and selling points",
    fields: [
      {
        key: "product_name",
        label: "Product Name",
        type: "text",
        placeholder: "Enter product name",
        required: true,
      },
      {
        key: "brand_name",
        label: "Brand Name",
        type: "text",
        placeholder: "Enter brand name",
      },
      {
        key: "product_category",
        label: "Product Category",
        type: "text",
        placeholder: "e.g. Electronics, Fashion, Beauty",
      },
      {
        key: "key_features",
        label: "Key Features",
        type: "textarea",
        placeholder: "List the product's main features",
      },
      {
        key: "product_price",
        label: "Price",
        type: "text",
        placeholder: "e.g. ₹1,499",
      },
      {
        key: "product_url",
        label: "Product URL",
        type: "url",
        placeholder: "https://example.com/product",
      },
      {
        key: "target_customer",
        label: "Target Customer",
        type: "text",
        placeholder: "Who is this product for?",
      },
      {
        key: "special_offer",
        label: "Special Offer",
        type: "text",
        placeholder: "Optional discount or offer",
      },
    ],
  },

  marketing: {
    label: "Marketing",
    description: "Campaign, brand and promotion information",
    fields: [
      {
        key: "campaign_name",
        label: "Campaign Name",
        type: "text",
        placeholder: "Enter campaign name",
      },
      {
        key: "brand_name",
        label: "Brand Name",
        type: "text",
        placeholder: "Enter brand name",
      },
      {
        key: "product_service",
        label: "Product / Service",
        type: "text",
        placeholder: "What are you promoting?",
      },
      {
        key: "campaign_objective",
        label: "Campaign Objective",
        type: "select",
        options: [
          { label: "Brand Awareness", value: "brand_awareness" },
          { label: "Engagement", value: "engagement" },
          { label: "Website Traffic", value: "website_traffic" },
          { label: "Lead Generation", value: "lead_generation" },
          { label: "Sales", value: "sales" },
        ],
      },
      {
        key: "target_audience",
        label: "Target Audience",
        type: "text",
        placeholder: "Describe your target audience",
      },
      {
        key: "offer_promotion",
        label: "Offer / Promotion",
        type: "text",
        placeholder: "Optional offer or promotion",
      },
      {
        key: "website_url",
        label: "Website URL",
        type: "url",
        placeholder: "https://example.com",
      },
    ],
  },

  discoveries: {
    label: "Discoveries",
    description: "Interesting facts, places and discoveries",
    fields: [
      {
        key: "discovery_topic",
        label: "Discovery Topic",
        type: "text",
        placeholder: "What is this discovery about?",
        required: true,
      },
      {
        key: "subject_name",
        label: "Subject / Place Name",
        type: "text",
        placeholder: "Enter the name",
      },
      {
        key: "location",
        label: "Location",
        type: "text",
        placeholder: "Where was it discovered?",
      },
      {
        key: "interesting_facts",
        label: "Interesting Facts",
        type: "textarea",
        placeholder: "Add facts you want included",
      },
      {
        key: "reference_url",
        label: "Reference URL",
        type: "url",
        placeholder: "https://example.com",
      },
    ],
  },

  education: {
    label: "Education",
    description: "Educational and learning content",
    fields: [
      {
        key: "topic",
        label: "Topic",
        type: "text",
        placeholder: "Enter the educational topic",
        required: true,
      },
      {
        key: "subject",
        label: "Subject",
        type: "text",
        placeholder: "e.g. Science, History, Technology",
      },
      {
        key: "key_learning",
        label: "Key Learning",
        type: "textarea",
        placeholder: "What should viewers learn?",
      },
      {
        key: "difficulty_level",
        label: "Difficulty Level",
        type: "select",
        options: [
          { label: "Beginner", value: "beginner" },
          { label: "Intermediate", value: "intermediate" },
          { label: "Advanced", value: "advanced" },
        ],
      },
    ],
  },

  entertainment: {
    label: "Entertainment",
    description: "General entertainment and creative content",
    fields: [
      {
        key: "entertainment_type",
        label: "Entertainment Type",
        type: "select",
        options: [
          { label: "Comedy", value: "comedy" },
          { label: "Music", value: "music" },
          { label: "Dance", value: "dance" },
          { label: "Lifestyle", value: "lifestyle" },
          { label: "Challenge", value: "challenge" },
          { label: "Other", value: "other" },
        ],
      },
      {
        key: "content_context",
        label: "Content Context",
        type: "textarea",
        placeholder: "Describe what happens in this reel",
      },
    ],
  },

  other: {
    label: "Other",
    description: "General content information",
    fields: [
      {
        key: "content_topic",
        label: "Content Topic",
        type: "text",
        placeholder: "What is this reel about?",
        required: true,
      },
      {
        key: "additional_context",
        label: "Additional Information",
        type: "textarea",
        placeholder: "Add any important context for AI",
      },
    ],
  },
};

export interface CategoryRatingConfig {
    type: string;
    label: string;
    description: string;
    sourceType: "external" | "internal";
}

const categoryRatingConfigs: Record<string, CategoryRatingConfig> = {
    movie_clips: {
        type: "imdb",
        label: "IMDb Rating",
        description: "Verified IMDb rating",
        sourceType: "external",
    },
    game_clips: {
        type: "game",
        label: "Game Rating",
        description: "Rating from a reliable external source",
        sourceType: "external",
    },
    entertainment: {
        type: "content",
        label: "Content Rating",
        description: "Internal content evaluation",
        sourceType: "internal",
    },
    marketing: {
        type: "marketing_research",
        label: "Marketing Research Rating",
        description: "AI evaluation of marketing effectiveness",
        sourceType: "internal",
    },
    products: {
        type: "product_research",
        label: "Product Research Rating",
        description: "AI evaluation of product value and appeal",
        sourceType: "internal",
    },
    education: {
        type: "educational_value",
        label: "Educational Value Rating",
        description: "AI evaluation of educational usefulness",
        sourceType: "internal",
    },
    discoveries: {
        type: "discovery",
        label: "Discovery Rating",
        description: "AI evaluation of discovery interest and value",
        sourceType: "internal",
    },
    other: {
        type: "general",
        label: "Content Rating",
        description: "General content quality evaluation",
        sourceType: "internal",
    },
};

export function getCategoryRatingConfig(
    category: string
): CategoryRatingConfig | null {
    return categoryRatingConfigs[category] ?? null;
}

export function getCategoryConfig(
  category: string
): CategoryConfig | null {
  return categoryConfigs[category] ?? null;
}

export function getCategoryFields(
  category: string
): CategoryField[] {
  return getCategoryConfig(category)?.fields ?? [];
}
