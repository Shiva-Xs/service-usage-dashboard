import api from '../../src/api.js'

export function onRequest({ request }) {
  const { data, status } = api(new URL(request.url), request.method)
  return Response.json(data, { status })
}
