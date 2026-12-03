import { createRoute } from "@tanstack/react-router"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { z } from "zod"

import { LoginPage } from "./LoginPage"
import { mockFetchJson, renderWithRouter } from "@/test/utils"

function renderLogin(path = "/login") {
  return renderWithRouter(
    (root) => [
      createRoute({
        getParentRoute: () => root,
        path: "/login",
        validateSearch: z.object({ redirect: z.string().optional().catch(undefined) }),
        component: LoginPage,
      }),
      createRoute({ getParentRoute: () => root, path: "/users", component: () => <p>Users page</p> }),
    ],
    path,
  )
}

const USER = { id: "1", name: "Admin", email: "admin@example.com", role: "admin", status: "active" }

describe("LoginPage", () => {
  it("should show field errors and not call the API when the form is empty", async () => {
    const fetchMock = mockFetchJson(200, { success: true, data: USER, message: "OK" })
    await renderLogin()
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }))
    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument()
    expect(screen.getByText("Enter your password")).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("should show the server message when login fails", async () => {
    mockFetchJson(400, { success: false, data: null, message: "Invalid email or password" })
    await renderLogin()
    await userEvent.type(screen.getByLabelText("Email"), "admin@example.com")
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password")
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password")
  })

  it("should go to the redirect path after signing in", async () => {
    mockFetchJson(200, { success: true, data: USER, message: "Signed in" })
    await renderLogin("/login?redirect=%2Fusers")
    await userEvent.type(screen.getByLabelText("Email"), "admin@example.com")
    await userEvent.type(screen.getByLabelText("Password"), "right-password")
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }))
    expect(await screen.findByText("Users page")).toBeInTheDocument()
  })

  it("should ignore a redirect to another site", async () => {
    mockFetchJson(200, { success: true, data: USER, message: "Signed in" })
    await renderLogin("/login?redirect=https%3A%2F%2Fevil.example")
    await userEvent.type(screen.getByLabelText("Email"), "admin@example.com")
    await userEvent.type(screen.getByLabelText("Password"), "right-password")
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }))
    expect(await screen.findByText("Home page")).toBeInTheDocument()
  })
})
