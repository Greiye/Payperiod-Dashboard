import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import Dashboard from "../src/App.jsx";

describe("Dashboard smoke test", () => {
  it("renders the header and a spending total", () => {
    render(<Dashboard />);
    expect(screen.getByText("Biweekly Pay Period Dashboard")).toBeTruthy();
    expect(document.body.textContent).toMatch(/\$\d/);
  });
  it("survives clicking every button once", () => {
    render(<Dashboard />);
    for (const b of screen.getAllByRole("button").slice(0, 40)) fireEvent.click(b);
    expect(screen.getByText("Biweekly Pay Period Dashboard")).toBeTruthy();
  });
});
