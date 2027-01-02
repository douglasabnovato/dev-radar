/*
 * Profile.js · perfil do dev no GitHub dentro do app, com carregamento e falha em português.
 */
import React, { useState } from "react";
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { WebView } from "react-native-webview";
import { githubProfileUrl } from "../config";

/* Abre https://github.com/<usuario> (o nome chega pelos parâmetros da rota). Sem isto, a tela ficava branca enquanto carregava, e a falha
   de rede aparecia em inglês (#125). */
function Profile({ route }) {
  /* Cada tentativa monta a WebView de novo: depois de uma falha, ela pode não ter página para recarregar */
  const [attempt, setAttempt] = useState(0);

  return (
    <WebView
      key={attempt}
      style={{ flex: 1 }}
      source={{ uri: githubProfileUrl(route.params?.github_username) }}
      startInLoadingState
      renderLoading={() => (
        <View style={styles.cover}>
          <ActivityIndicator size="large" color="#7D40E7" />
          <Text style={styles.message} accessibilityLiveRegion="polite">Carregando o perfil…</Text>
        </View>
      )}
      renderError={() => (
        <View style={styles.cover}>
          <Text style={styles.message} accessibilityLiveRegion="polite">Não foi possível abrir o perfil no GitHub. Confira a sua internet.</Text>
          <TouchableOpacity onPress={() => setAttempt((n) => n + 1)} style={styles.retry} accessibilityRole="button">
            <Text style={styles.retryText}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  /* Cobre a WebView inteira: sem o fundo, a página de erro do sistema aparece por trás */
  cover: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#FFF",
  },

  message: {
    marginTop: 16,
    textAlign: "center",
    color: "#333",
    fontSize: 16,
  },

  retry: {
    marginTop: 16,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: "#7D40E7",
  },

  retryText: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 16,
  },
});

export default Profile;
/* fim de Profile.js */
