import { describe, expect, it } from "vitest"

import { toQueryString } from "./api"

describe("toQueryString", () => {
  it("should skip empty values and encode the rest", () => {
    expect(toQueryString({ q: "#10 a", status: undefined, page: 2, sort: "" })).toBe("?q=%2310+a&page=2")
  })

  it("should return an empty string when nothing is set", () => {
    expect(toQueryString({ q: undefined })).toBe("")
  })
})
