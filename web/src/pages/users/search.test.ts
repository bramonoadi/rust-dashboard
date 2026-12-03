import { describe, expect, it } from "vitest"

import { usersSearchSchema } from "./search"

describe("usersSearchSchema", () => {
  it("should keep valid filters from the URL", () => {
    const input = { q: "ayu", role: "editor", page: 2, sort: "name", dir: "asc", new: true }
    expect(usersSearchSchema.parse(input)).toEqual(input)
  })

  it("should drop invalid values instead of failing the page", () => {
    const parsed = usersSearchSchema.parse({ role: "Bad Role!", page: 0, sort: "password_hash", dir: "up" })
    expect(parsed).toEqual({ q: undefined, role: undefined, page: undefined, sort: undefined, dir: undefined, new: undefined })
  })
})
