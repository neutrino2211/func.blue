/**
 * HTTP client for func.blue functions
 */

// Host imports
@external("blue_func", "http_fetch")
declare function http_fetch(
  method_ptr: usize,
  method_len: i32,
  url_ptr: usize,
  url_len: i32,
  body_ptr: usize,
  body_len: i32
): i32;

@external("blue_func", "http_response_status")
declare function http_response_status(response_id: i32): i32;

@external("blue_func", "http_response_body_len")
declare function http_response_body_len(response_id: i32): i32;

@external("blue_func", "http_response_body_read")
declare function http_response_body_read(response_id: i32, buf_ptr: usize, buf_len: i32): i32;

/**
 * HTTP request configuration
 */
export class HttpRequest {
  url: string;
  method: string = "GET";
  headers: Map<string, string> = new Map();
  body: string | null = null;

  constructor(url: string) {
    this.url = url;
  }

  static get(url: string): HttpRequest {
    const req = new HttpRequest(url);
    req.method = "GET";
    return req;
  }

  static post(url: string): HttpRequest {
    const req = new HttpRequest(url);
    req.method = "POST";
    return req;
  }

  setHeader(name: string, value: string): HttpRequest {
    this.headers.set(name, value);
    return this;
  }

  setBody(body: string): HttpRequest {
    this.body = body;
    return this;
  }

  setJsonBody<T>(value: T): HttpRequest {
    this.body = JSON.stringify(value);
    this.headers.set("Content-Type", "application/json");
    return this;
  }
}

/**
 * HTTP response
 */
export class HttpResponse {
  status: i32;
  body: string;

  constructor(status: i32, body: string) {
    this.status = status;
    this.body = body;
  }

  isSuccess(): bool {
    return this.status >= 200 && this.status < 300;
  }

  json<T>(): T {
    return JSON.parse<T>(this.body);
  }
}

/**
 * Perform an HTTP request
 */
export function fetch(request: HttpRequest): HttpResponse {
  const methodBytes = String.UTF8.encode(request.method);
  const urlBytes = String.UTF8.encode(request.url);

  let bodyPtr: usize = 0;
  let bodyLen: i32 = 0;
  let bodyBytes: ArrayBuffer | null = null;

  if (request.body != null) {
    bodyBytes = String.UTF8.encode(request.body!);
    bodyPtr = changetype<usize>(bodyBytes);
    bodyLen = bodyBytes.byteLength;
  }

  const responseId = http_fetch(
    changetype<usize>(methodBytes),
    methodBytes.byteLength,
    changetype<usize>(urlBytes),
    urlBytes.byteLength,
    bodyPtr,
    bodyLen
  );

  if (responseId < 0) {
    return new HttpResponse(-1, "HTTP request failed");
  }

  // Get response status
  const status = http_response_status(responseId);

  // Get response body
  const bodyLength = http_response_body_len(responseId);
  let responseBody = "";

  if (bodyLength > 0) {
    const buffer = new ArrayBuffer(bodyLength);
    const readLen = http_response_body_read(responseId, changetype<usize>(buffer), bodyLength);
    if (readLen > 0) {
      responseBody = String.UTF8.decode(buffer.slice(0, readLen));
    }
  }

  return new HttpResponse(status, responseBody);
}

/**
 * Convenience function for GET requests
 */
export function httpGet(url: string): HttpResponse {
  return fetch(HttpRequest.get(url));
}

/**
 * Convenience function for POST requests with JSON body
 */
export function httpPostJson<T>(url: string, body: T): HttpResponse {
  return fetch(HttpRequest.post(url).setJsonBody(body));
}
