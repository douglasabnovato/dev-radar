/* Testes da tela do perfil (#125): carregamento, falha de rede em português e nova tentativa. A WebView é simulada e segue o contrato da
   biblioteca: mostra o renderLoading só com startInLoadingState, e o renderError depois de uma falha. Nada sai da máquina */
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import Profile from "./Profile";

/* Cada WebView montada entra na lista, com o meio de terminar a carga: "pronta" ou "falha" */
const mockOpened = [];
jest.mock("react-native-webview", () => {
  const { useState, useEffect } = require("react");
  const { View } = require("react-native");
  const WebView = ({ source, startInLoadingState, renderLoading, renderError }) => {
    const [state, setState] = useState(startInLoadingState ? "carregando" : "pronta");
    useEffect(() => {
      mockOpened.push({ uri: source.uri, finish: setState });
    }, []);
    return (
      <View testID="github">
        {state === "carregando" && renderLoading?.()}
        {state === "falha" && renderError?.("NSURLErrorDomain", -1009, "The Internet connection appears to be offline.")}
      </View>
    );
  };
  return { WebView };
});

const finish = (state) => act(async () => mockOpened.at(-1).finish(state));
const FALHA = "Não foi possível abrir o perfil no GitHub. Confira a sua internet.";

beforeEach(() => {
  mockOpened.length = 0;
});

test("mostra que está carregando até o perfil abrir", async () => {
  await render(<Profile route={{ params: { github_username: "ana" } }} />);
  expect(mockOpened.map((w) => w.uri)).toEqual(["https://github.com/ana"]);
  expect(screen.getByText("Carregando o perfil…")).toBeOnTheScreen();
  await finish("pronta");
  expect(screen.queryByText("Carregando o perfil…")).toBeNull();
});

test("sem rede, avisa em português e, ao tentar novamente, abre o perfil", async () => {
  await render(<Profile route={{ params: { github_username: "ana" } }} />);
  await finish("falha");
  expect(screen.getByText(FALHA)).toHaveProp("accessibilityLiveRegion", "polite");
  expect(screen.queryByText(/offline/)).toBeNull();

  await fireEvent.press(screen.getByText("Tentar novamente"));
  expect(screen.queryByText(FALHA)).toBeNull();
  expect(screen.getByText("Carregando o perfil…")).toBeOnTheScreen();
  expect(mockOpened.map((w) => w.uri)).toEqual(["https://github.com/ana", "https://github.com/ana"]);
  await finish("pronta");
  expect(screen.getByTestId("github")).toBeOnTheScreen();
  expect(screen.queryByText("Carregando o perfil…")).toBeNull();
});
/* fim de Profile.test.js */
