import { describe, expect, it, vi } from "vitest"

import { ApiError, api, apiRequest, errorMessage } from "./api"
import { mockFetchJson } from "@/test/utils"

describe("apiRequest", () => {
  it("should return data when the API answers success", async () => {
    mockFetchJson(200, { success: true, data: { id: 1 }, message: "OK" })
    await expect(apiRequest("/thing")).resolves.toEqual({ id: 1 })
  })

  it("should throw ApiError with the server message and status when it fails", async () => {
    mockFetchJson(409, { success: false, data: null, message: "Email is already in use" })
    const error = await apiRequest("/users").catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, message: "Email is already in use" })
  })

  it("should treat success: false as an error even on HTTP 200", async () => {
    mockFetchJson(200, { success: false, data: null, message: "Nope" })
    await expect(apiRequest("/thing")).rejects.toThrow("Nope")
  })

  it("should give a generic message when the body is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>Bad gateway</html>", { status: 502 })))
    await expect(apiRequest("/thing")).rejects.toMatchObject({ status: 502, message: "Request failed (502)" })
  })

  it("should report a network failure as status 0", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))))
    await expect(apiRequest("/thing")).rejects.toMatchObject({ status: 0 })
  })

  it("should send cookies and a JSON body", async () => {
    const fetchMock = mockFetchJson(200, { success: true, data: null, message: "OK" })
    await api.post("/auth/login", { email: "a@b.c" })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("/api/auth/login")
    expect(init.method).toBe("POST")
    expect(init.credentials).toBe("include")
    expect(init.body).toBe(JSON.stringify({ email: "a@b.c" }))
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" })
  })
})

describe("errorMessage", () => {
  it("should use the error's message, or a fallback for anything else", () => {
    expect(errorMessage(new Error("Boom"))).toBe("Boom")
    expect(errorMessage("weird")).toBe("Something went wrong")
  })
})
