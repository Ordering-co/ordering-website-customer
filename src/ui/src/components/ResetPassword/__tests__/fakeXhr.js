export const ROOT = 'https://api.example.test/v400/en/demo'

/* The browser's XMLHttpRequest as a stand-in for the SDK of ordering-components (it is the one that talks to the API): the
   requests the page really sends are kept in `requests`, and each answer is what the test says for its path. */
// `routes` answers by path: a function or a { status, body } (or 'network' / 'hang'); a path it does not list is a 404
export class FakeXhr {
  static requests = []
  static routes = {}

  open (method, url) {
    this.method = method
    this.url = url
    this.headers = {}
  }

  setRequestHeader (name, value) {
    this.headers[name] = value
  }

  send (body) {
    this.body = body ? JSON.parse(body) : null
    FakeXhr.requests.push(this)
    const path = this.url.replace(ROOT, '')
    const route = FakeXhr.routes[path]
    const answer = typeof route === 'function' ? route(this) : route
    if (answer === 'hang') return
    setTimeout(() => {
      if (this.aborted) return
      if (answer === 'network') {
        this.onerror(new Error('Network Error'))
        return
      }
      const { status, body: json } = answer || { status: 404, body: '<html>Not Found</html>' }
      this.status = status
      this.response = typeof json === 'string' ? json : JSON.stringify(json)
      this.onload()
    }, 0)
  }

  abort () {
    this.aborted = true
  }
}

export const calls = (path) => FakeXhr.requests.filter((request) => request.url === `${ROOT}${path}`)
