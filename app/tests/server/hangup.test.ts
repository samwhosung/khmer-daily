// @vitest-environment node
import { once } from 'node:events'
import { connect, type AddressInfo } from 'node:net'
import { type ServerType, serve } from '@hono/node-server'
import { afterEach, expect, it, vi } from 'vitest'
import { ORIGIN, setup } from './helpers'

let server: ServerType | undefined
afterEach(() => {
  server?.close()
  vi.restoreAllMocks()
})

it('a phone that hangs up while it is still sending is no error of the server', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { app, db } = setup()
  const statuses: number[] = []
  const fetch = async (...args: Parameters<typeof app.fetch>) => {
    const res = await app.fetch(...args)
    statuses.push(res.status)
    return res
  }
  server = serve({ fetch, port: 0, hostname: '127.0.0.1' })
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  const head = (path: string) => `POST ${path} HTTP/1.1\r\nHost: localhost\r\nOrigin: ${ORIGIN}\r\nContent-Type: application/json\r\n`

  for (const length of ['Content-Length: 100000\r\n\r\n{"name":', 'Transfer-Encoding: chunked\r\n\r\n8\r\n{"name":\r\n']) {
    const phone = connect(port, '127.0.0.1')
    await once(phone, 'connect')
    phone.write(head('/api/auth/register/code') + length)
    await new Promise((r) => setTimeout(r, 50))
    phone.resetAndDestroy()
  }
  await vi.waitFor(() => expect(statuses).toEqual([400, 400]))
  expect(db.prepare('SELECT * FROM problems').all()).toEqual([])
  expect(error).not.toHaveBeenCalled()
})

it('a real one still is', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { app, db } = setup()
  db.exec('DROP TABLE users')
  expect((await app.request('/api/auth/open')).status).toBe(500)
  expect(db.prepare('SELECT kind FROM problems').all()).toEqual([{ kind: 'server' }])
  expect(error).toHaveBeenCalledOnce()
})
