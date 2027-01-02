/*
 * App.test.js · estados da tela (carregando, erro com retry, vazio, lista) e cadastro com mensagem da API.
 */
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import App from "./App";
import api from "./services/api";

vi.mock("./services/api", async () => {
  const actual = await vi.importActual("./services/api");
  return { __esModule: true, ...actual, default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } };
});

const DEV = { _id: "1", name: "Ana", github_username: "ana", avatar_url: "a.png", bio: "", techs: ["react"] };

describe("App", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.navigator.geolocation = { getCurrentPosition: (ok) => ok({ coords: { latitude: -21.76, longitude: -43.35 } }) };
  });

  test("mostra erro com Tentar novamente e depois a lista", async () => {
    api.get.mockRejectedValueOnce(new Error("Network Error")).mockResolvedValueOnce({ data: [DEV] });
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível falar com o servidor");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("heading", { name: "Ana" })).toBeInTheDocument();
  });

  test("cadastro depois de uma falha na lista carrega a lista de novo", async () => {
    api.get.mockRejectedValueOnce(new Error("Network Error")).mockResolvedValueOnce({ data: [DEV] });
    api.post.mockResolvedValueOnce({ status: 201, data: DEV });
    render(<App />);
    await screen.findByRole("alert");
    fireEvent.change(screen.getByLabelText("Usuário do GitHub"), { target: { value: "ana" } });
    fireEvent.change(screen.getByLabelText("Tecnologias"), { target: { value: "react" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByRole("heading", { name: "Ana" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("a posição do navegador entra arredondada, com cerca de 1 km", async () => {
    global.navigator.geolocation = { getCurrentPosition: (ok) => ok({ coords: { latitude: -21.764234, longitude: -43.350312 } }) };
    api.get.mockResolvedValueOnce({ data: [] });
    render(<App />);
    await screen.findByText(/Nenhum dev cadastrado/);
    expect(screen.getByLabelText("Latitude")).toHaveValue(-21.76);
    expect(screen.getByLabelText("Longitude")).toHaveValue(-43.35);
  });

  /* A posição chega quando o teste manda, como no navegador que demora a responder (#132) */
  test.each([["Latitude", "Longitude"], ["Longitude", "Latitude"]])("com só a %s digitada, a posição que chega depois não mexe em nenhum dos dois campos", async (typed, empty) => {
    let arrive;
    global.navigator.geolocation = { getCurrentPosition: (ok) => (arrive = () => ok({ coords: { latitude: -21.764234, longitude: -43.350312 } })) };
    api.get.mockResolvedValueOnce({ data: [] });
    render(<App />);
    await screen.findByText(/Nenhum dev cadastrado/);
    fireEvent.change(screen.getByLabelText(typed), { target: { value: "0" } });
    act(() => arrive());
    expect(screen.getByLabelText(typed)).toHaveValue(0);
    expect(screen.getByLabelText(empty)).toHaveValue(null);
    expect(screen.queryByText("Buscando sua localização…")).toBeNull();
  });

  test("remover anuncia a saída e leva o foco ao título da lista", async () => {
    api.get.mockResolvedValueOnce({ data: [DEV] });
    api.delete.mockResolvedValueOnce({ status: 204 });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<App />);
    fireEvent.click(await screen.findByRole("button", { name: /Remover/ }));
    expect(await screen.findByText("ana saiu do radar.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Devs cadastrados" })).toHaveFocus();
  });

  test("mostra estado vazio", async () => {
    api.get.mockResolvedValueOnce({ data: [] });
    render(<App />);
    expect(await screen.findByText(/Nenhum dev cadastrado/)).toBeInTheDocument();
  });

  test("cadastra e exibe a mensagem de erro da API quando o usuário não existe", async () => {
    api.get.mockResolvedValueOnce({ data: [] });
    api.post.mockRejectedValueOnce({ response: { data: { error: "Usuário do GitHub não encontrado." } } }).mockResolvedValueOnce({ status: 201, data: DEV });
    render(<App />);
    await screen.findByText(/Nenhum dev cadastrado/);
    fireEvent.change(screen.getByLabelText("Usuário do GitHub"), { target: { value: "x" } });
    fireEvent.change(screen.getByLabelText("Tecnologias"), { target: { value: "react" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Usuário do GitHub não encontrado.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Dev cadastrado!")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ana" })).toBeInTheDocument();
    expect(api.post).toHaveBeenLastCalledWith("/devs", { github_username: "x", techs: "react", latitude: -21.76, longitude: -43.35 });
  });
});
/* fim de App.test.js */
