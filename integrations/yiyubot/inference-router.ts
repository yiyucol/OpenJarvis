import type {
  ModelProvider,
  ModelRequest,
  ModelResponse,
  RoutingPolicy,
} from "./contracts";

/**
 * Deterministic, default-deny inference router.
 * Fallbacks are explicit; there is no implicit cloud escalation.
 */
export class YiyuInferenceRouter {
  private readonly providers: Map<string, ModelProvider>;

  constructor(providers: readonly ModelProvider[]) {
    const registry = new Map<string, ModelProvider>();
    for (const provider of providers) {
      if (!provider.id.trim()) throw new Error("Provider id cannot be empty");
      if (registry.has(provider.id)) {
        throw new Error(`Duplicate provider id: ${provider.id}`);
      }
      registry.set(provider.id, provider);
    }
    this.providers = registry;
  }

  async generate(
    request: ModelRequest,
    policy: RoutingPolicy,
  ): Promise<ModelResponse> {
    if (!request.requestId.trim() || !request.model.trim()) {
      throw new Error("requestId and model are required");
    }
    if (request.messages.length === 0) {
      throw new Error("At least one message is required");
    }
    if (policy.allowedProviders.length === 0) {
      throw new Error("No inference providers are allowed by policy");
    }

    const allowed = new Set(policy.allowedProviders);
    const primary = policy.allowedProviders[0];
    const fallbackIds = policy.fallbackProviderIds ?? [];
    const candidates = [primary, ...fallbackIds.filter((id) => id !== primary)];

    for (const id of candidates) {
      if (!allowed.has(id)) continue;
      const provider = this.providers.get(id);
      if (!provider || !provider.supports(request.model)) continue;

      if (provider.isCloud && !policy.allowCloud) continue;
      if (
        provider.isCloud &&
        request.sensitivity === "sensitive" &&
        !policy.allowSensitiveCloud
      ) continue;

      let healthy = false;
      try {
        healthy = await provider.health();
      } catch {
        healthy = false;
      }
      if (!healthy) continue;

      try {
        return await provider.generate(request);
      } catch {
        // Continue only to the explicitly configured fallback list.
      }
    }

    throw new Error(
      "No permitted, healthy provider could complete this request; no implicit cloud fallback was used",
    );
  }
}
