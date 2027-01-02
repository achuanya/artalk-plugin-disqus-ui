import type { Context } from 'artalk'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setupAvatar } from '../src/editor/avatar'
import type { EditorRefs } from '../src/shared/types'
import { sha256HexSync } from '../src/utils/sha256'

const GRAVATAR = {
  mirror: 'https://www.gravatar.com/avatar/',
  params: 'sha256=1&d=mp&s=240',
}

function buildAvatarEnv(email = '') {
  const $email = document.createElement('input')
  $email.value = email
  const $avatarImg = document.createElement('img')
  // setupAvatar only touches $email and $avatarImg; the rest of EditorRefs is
  // irrelevant for this URL contract, hence the partial cast.
  const refs = { $email, $avatarImg } as unknown as EditorRefs
  const ctx = {
    getConf: () => ({ gravatar: GRAVATAR }),
  } as unknown as Context
  return { ctx, refs, $email, $avatarImg }
}

const gravatarUrl = (input: string) =>
  `${GRAVATAR.mirror}${sha256HexSync(input)}?${GRAVATAR.params}`

afterEach(() => {
  vi.restoreAllMocks()
})

describe('setupAvatar', () => {
  it('renders the configured default avatar while the email is empty', () => {
    const { ctx, refs, $avatarImg } = buildAvatarEnv()
    const controller = setupAvatar(ctx, refs)

    // Empty email must still produce a loadable URL that resolves to the
    // default avatar (d=mp), never an empty/broken image.
    expect($avatarImg.getAttribute('src')).toBe(gravatarUrl(''))
    controller.dispose()
  })

  it('switches to the email hash and back to the default when cleared', async () => {
    const { ctx, refs, $email, $avatarImg } = buildAvatarEnv()
    const controller = setupAvatar(ctx, refs)

    $email.value = 'abc'
    $email.dispatchEvent(new Event('change'))
    await vi.waitFor(() => {
      expect($avatarImg.getAttribute('src')).toBe(gravatarUrl('abc'))
    })

    $email.value = ''
    $email.dispatchEvent(new Event('change'))
    await vi.waitFor(() => {
      expect($avatarImg.getAttribute('src')).toBe(gravatarUrl(''))
    })
    controller.dispose()
  })
})
