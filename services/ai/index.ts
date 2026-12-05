
import { MockAIProvider } from "./mock-provider";
import { OpenRouterAIProvider } from "./openrouter-provider";
import type { AIProvider } from "./provider";

export function getAIProvider(): AIProvider {
  const provider = process.env.AI_PROVIDER || "openrouter";

  if (provider === "mock") {
    console.log("Using Mock AI Provider");
    return new MockAIProvider();
  }

  if (provider !== "openrouter") {
    throw new Error(`Unsupported AI provider: ${provider}`);
  }

  console.log("Using OpenRouter AI Provider");
  return new OpenRouterAIProvider();
}
