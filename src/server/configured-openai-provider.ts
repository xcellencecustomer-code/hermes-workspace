import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import YAML from 'yaml'

type ModelEntry = {
  model?: unknown
  id?: unknown
  provider?: unknown
}

type ProviderConfig = {
  type?: unknown
  base_url?: unknown
  api_key?: unknown
  api_key_env?: unknown
  key_env?: unknown
  api_mode?: unknown
  models?: unknown
}

export type ConfiguredOpenAIProvider = {
  provider: string
  model: string
  baseUrl: string
  apiKey: string
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function resolveEnvValue(value: string): string {
  const match = value.match(/^\$\{([A-Z0-9_]+)\}$/)
  return match ? (process.env[match[1]] ?? '') : value
}

function readModelProvider(
  hermesHome: string,
  model: string,
): string {
  try {
    const entries = JSON.parse(
      fs.readFileSync(path.join(hermesHome, 'models.json'), 'utf-8'),
    ) as Array<ModelEntry>
    for (const entry of entries) {
      const id = readString(entry.model) || readString(entry.id)
      if (id === model) return readString(entry.provider)
    }
  } catch {
    // Config.yaml can still identify the provider.
  }
  return ''
}

export function resolveConfiguredOpenAIProvider(
  requestedModel: string,
  hermesHome = process.env.HERMES_HOME ??
    process.env.CLAUDE_HOME ??
    path.join(os.homedir(), '.hermes'),
): ConfiguredOpenAIProvider | null {
  const trimmedModel = requestedModel.trim()
  if (!trimmedModel) return null

  try {
    const parsed = YAML.parse(
      fs.readFileSync(path.join(hermesHome, 'config.yaml'), 'utf-8'),
    ) as Record<string, unknown>
    const providers =
      parsed.providers &&
      typeof parsed.providers === 'object' &&
      !Array.isArray(parsed.providers)
        ? (parsed.providers as Record<string, ProviderConfig>)
        : {}

    const slash = trimmedModel.indexOf('/')
    const explicitProvider = slash > 0 ? trimmedModel.slice(0, slash) : ''
    const model = slash > 0 ? trimmedModel.slice(slash + 1) : trimmedModel
    const provider =
      explicitProvider || readModelProvider(hermesHome, model) ||
      Object.entries(providers).find(([, config]) =>
        Array.isArray(config.models) &&
        config.models.some((entry) => readString(entry) === model),
      )?.[0] ||
      ''
    if (!Object.prototype.hasOwnProperty.call(providers, provider)) return null
    const config = providers[provider]

    const baseUrl = readString(config.base_url).replace(/\/+$/, '')
    const providerType = readString(config.type).toLowerCase()
    const apiMode = readString(config.api_mode).toLowerCase()
    if (
      !baseUrl ||
      (providerType && providerType !== 'openai') ||
      (apiMode && apiMode !== 'chat_completions')
    ) {
      return null
    }

    const envKey =
      readString(config.api_key_env) || readString(config.key_env)
    const apiKey =
      (envKey ? process.env[envKey] ?? '' : '') ||
      resolveEnvValue(readString(config.api_key))
    if (!apiKey) return null

    return { provider, model, baseUrl, apiKey }
  } catch {
    return null
  }
}
