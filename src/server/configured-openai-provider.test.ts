import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { resolveConfiguredOpenAIProvider } from './configured-openai-provider'

const tempDirs: Array<string> = []

afterEach(() => {
  delete process.env.OLLAMA_API_KEY
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('resolveConfiguredOpenAIProvider', () => {
  it('resolves a model from models.json to its configured cloud provider', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-provider-'))
    tempDirs.push(home)
    process.env.OLLAMA_API_KEY = 'ollama-cloud-secret'
    fs.writeFileSync(
      path.join(home, 'models.json'),
      JSON.stringify([
        {
          provider: 'ollama-cloud',
          model: 'kimi-k2.6',
          name: 'Kimi K2.6',
        },
      ]),
    )
    fs.writeFileSync(
      path.join(home, 'config.yaml'),
      [
        'providers:',
        '  ollama-cloud:',
        '    type: openai',
        '    base_url: https://ollama.com/v1',
        '    api_key_env: OLLAMA_API_KEY',
        '    api_mode: chat_completions',
      ].join('\n'),
    )

    expect(resolveConfiguredOpenAIProvider('kimi-k2.6', home)).toEqual({
      provider: 'ollama-cloud',
      model: 'kimi-k2.6',
      baseUrl: 'https://ollama.com/v1',
      apiKey: 'ollama-cloud-secret',
    })
  })
})
