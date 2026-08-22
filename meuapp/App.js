
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
} from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";


Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function App() {
  const [token, setToken] = useState("");
  const [erro, setErro] = useState("");
  const [status, setStatus] = useState("Iniciando...");
  const [titulo, setTitulo] = useState("");  /////////////////////
  const [mensagem, setMensagem] = useState("");///////////////////////

  useEffect(() => {
    obterToken();
  }, []);

  

  
  async function obterToken() {
    try {
      setStatus("Verificando dispositivo...");

      if (!Device.isDevice) {
        setErro("Use um dispositivo físico.");
        return;
      }

      setStatus("Solicitando permissões...");

      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();

      let finalStatus = existingStatus;

      if (existingStatus !== "granted") {
        const { status } =
          await Notifications.requestPermissionsAsync();

        finalStatus = status;
      }

      if (finalStatus !== "granted") {
        setErro("Permissão de notificação negada.");
        return;
      }

      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ||
        Constants?.easConfig?.projectId;

      if (!projectId) {
        setErro(
          "ProjectId não encontrado. Verifique o app.json."
        );
        return;
      }

      setStatus("Obtendo token...");

      const pushToken = await Notifications.getExpoPushTokenAsync({
        projectId,
      });

      setToken(pushToken.data);
      setStatus("Token obtido com sucesso!");

      console.log("EXPO PUSH TOKEN:");
      console.log(pushToken.data);
    } catch (e) {
      console.log(e);
      setErro(JSON.stringify(e, null, 2));
    }
  }
  
///////////////////////

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.header}>Enviar Notificação</Text> 

      <Text style={styles.label}>Token do dispositivo</Text>
      <TextInput
        style={styles.input}
        value={token}
        onChangeText={setToken}   //colocando o direta no token no input 
        placeholder="ExponentPushToken[...]"
        editable={false}
        selectTextOnFocus
      />


      <Text style={styles.label}>Título da mensagem </Text> 
      <TextInput
        style={styles.input}
        value={titulo}
        onChangeText={setTitulo}
        placeholder="Ex: Promoção Especial"
      />
      <Text style={styles.helpText}>Título que aparecerá na notificação.</Text>

      <Text style={styles.label}>Mensagem</Text> 
      <TextInput
        style={[styles.input, styles.textarea]}
        value={mensagem}
        onChangeText={setMensagem}
        placeholder="Digite sua mensagem..."
        multiline
      />
      <Text style={styles.helpText}>Mensagem que será enviada na notificação.</Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => enviarNotificacao(token, titulo, mensagem, setTitulo, setMensagem)}
      >
        <Text style={styles.buttonText}>Enviar Notificação</Text>
      </TouchableOpacity>

      {erro ? (
        <>
          <Text style={styles.label}>Erro:</Text> 
          <Text style={styles.erro}>{erro}</Text>
        </>
      ) : null}
    </ScrollView>
  );
}

  async function enviarNotificacao(token, titulo, mensagem, setTitulo, setMensagem) {
    if (!mensagem || !mensagem.trim()) {
      Alert.alert('Atenção', 'Digite uma mensagem.');
      return;
    }

    if (!token) {
      Alert.alert('Atenção', 'Token do dispositivo não encontrado.');
      return;
    }

    try {
      const resposta = await fetch('https://exp.host/--/api/v2/push/send', { //&#39 da erro? pq? é uma entidade HTML
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: token,
          sound: 'default',
          title: titulo || 'Nova notificação',
          body: mensagem,
          data: { origem: 'painel' },
        }),
      });

      if (!resposta.ok) {
        const text = await resposta.text();
        console.log('Push error response:', resposta.status, text);
        Alert.alert('Erro', `Falha no envio (${resposta.status}).`);
        return;
      }

      const resultado = await resposta.json();
      console.log('Push enviado:', resultado);

      Alert.alert('Sucesso', 'Notificação enviada!');

      if (typeof setTitulo === 'function') setTitulo('');
      if (typeof setMensagem === 'function') setMensagem('');
    } catch (error) {
      console.log(error);

      Alert.alert('Erro', 'Não foi possível enviar a notificação.');
    }
  }


const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    justifyContent: "center",
  },
  titulo: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: "bold",
    marginTop: 15,
  },
  texto: {
    fontSize: 14,
  },
  token: {
    fontSize: 12,
    marginTop: 10,
  },
  erro: {
    color: "red",
    marginTop: 10,
  },
  header: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: "#dcdcdc",
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    backgroundColor: "#fff",
  },
  textarea: {
    height: 140,
    textAlignVertical: "top",
  },
  helpText: {
    color: "#6b6b6b",
    marginTop: 8,
    marginBottom: 8,
  },
  button: {
    backgroundColor: "#0066cc",
    paddingVertical: 14,
    borderRadius: 10,
    marginTop: 20,
    alignItems: "center",
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});