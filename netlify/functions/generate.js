"use strict";

const generateHandler = require("../../api/generate");

function normalizeHeaders(rawHeaders) {
  const normalized = {};
  if (!rawHeaders || typeof rawHeaders !== "object") {
    return normalized;
  }

  for (const [key, value] of Object.entries(rawHeaders)) {
    if (typeof value === "string") {
      normalized[key.toLowerCase()] = value;
    }
  }

  if (
    !normalized["x-forwarded-for"] &&
    normalized["x-nf-client-connection-ip"]
  ) {
    normalized["x-forwarded-for"] = normalized["x-nf-client-connection-ip"];
  }

  return normalized;
}

exports.handler = async function handler(event) {
  const headers = normalizeHeaders(event.headers);
  const rawBody =
    typeof event.body === "string"
      ? event.isBase64Encoded
        ? Buffer.from(event.body, "base64").toString("utf8")
        : event.body
      : undefined;

  const req = {
    method: (event.httpMethod || "GET").toUpperCase(),
    headers,
    body: rawBody,
    socket: {
      remoteAddress:
        headers["x-nf-client-connection-ip"] ||
        headers["client-ip"] ||
        "unknown",
    },
  };

  let statusCode = 200;
  const responseHeaders = {
    "Content-Type": "application/json; charset=utf-8",
  };
  let responseBody = "";

  const res = {
    setHeader(name, value) {
      responseHeaders[name] = String(value);
    },
    getHeader(name) {
      const target = name.toLowerCase();
      for (const [key, val] of Object.entries(responseHeaders)) {
        if (key.toLowerCase() === target) return val;
      }
      return undefined;
    },
    status(code) {
      statusCode = code;
      return res;
    },
    json(payload) {
      responseBody = JSON.stringify(payload);
      return res;
    },
    end(chunk) {
      if (typeof chunk === "string") {
        responseBody = chunk;
      }
      return res;
    },
  };

  try {
    await generateHandler(req, res);
  } catch (error) {
    statusCode = 500;
    responseBody = JSON.stringify({
      error: error?.message || "Internal server error.",
    });
  }

  return {
    statusCode,
    headers: responseHeaders,
    body: responseBody,
  };
};
