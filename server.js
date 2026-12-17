const http = require('node:http')
const { readFileSync } = require('node:fs')
const api = require('./src/api')

function handle(req, res) {
  const url = new URL(req.url, 'http://localhost')
  if (url.pathname === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    return res.end(readFileSync(__dirname + '/public/index.html'))
  }
  const { data, status } = api(url, req.method)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

if (require.main === module) {
  http.createServer(handle).listen(3000, '127.0.0.1', () => {
    console.log('Dashboard at http://localhost:3000')
  })
}

module.exports = handle
