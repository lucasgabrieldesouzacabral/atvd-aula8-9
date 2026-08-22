import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";

const SUPABASE_URL = "https://cgdkhufktnclezagrhek.supabase.co/rest/v1";
const SUPABASE_KEY = "sb_publishable_IPsf8cTazQXIOxTS-EvkdQ_G7bVSGCj";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function obterTokenPush() {
  if (!Device.isDevice)
    throw new Error("Use um dispositivo físico para obter o token.");
  const { status: atual } = await Notifications.getPermissionsAsync();
  const { status } =
    atual === "granted"
      ? { status: atual }
      : await Notifications.requestPermissionsAsync();
  if (status !== "granted") throw new Error("Permissão de notificação negada.");
  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ||
    Constants?.easConfig?.projectId;
  if (!projectId) throw new Error("ProjectId não encontrado no app.json.");
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

async function supabase(path, options = {}) {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `Erro na API (${response.status}).`);
  }
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

export default function App() {
  const [screen, setScreen] = useState("register");
  const [pushToken, setPushToken] = useState("");
  const [tokenStatus, setTokenStatus] = useState(
    "Capturando token do dispositivo...",
  );
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);

  useEffect(() => {
    obterTokenPush()
      .then((value) => {
        setPushToken(value);
        setTokenStatus("Token capturado automaticamente do seu dispositivo.");
      })
      .catch((error) => setTokenStatus(error.message));
  }, []);

  async function loadUsers() {
    try {
      setUsers(await supabase("/usuario?select=*&order=nome.asc"));
    } catch (error) {
      Alert.alert("Erro", "Não foi possível carregar os usuários.");
    }
  }

  function goToNotifications(user) {
    setCurrentUser(user);
    setScreen("notifications");
    loadUsers();
  }

  return (
    <KeyboardAvoidingView
      style={styles.safe}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {screen === "register" && (
        <RegisterScreen
          token={pushToken}
          tokenStatus={tokenStatus}
          onLogin={() => setScreen("login")}
          onRegistered={() => setScreen("login")}
        />
      )}
      {screen === "login" && (
        <LoginScreen
          onRegister={() => setScreen("register")}
          onLogin={goToNotifications}
        />
      )}
      {screen === "notifications" && (
        <NotificationScreen
          users={users}
          currentUser={currentUser}
          onBack={() => setScreen("login")}
          onReload={loadUsers}
        />
      )}
    </KeyboardAvoidingView>
  );
}

function Brand() {
  return (
    <View style={styles.brand}>
      <Text style={styles.brandIcon}>!</Text>
    </View>
  );
}

function Field({ label, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        placeholderTextColor="#98a2b3"
        {...props}
      />
    </View>
  );
}

function RegisterScreen({ token, tokenStatus, onLogin, onRegistered }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function register() {
    if (!name.trim() || !email.trim() || !password)
      return Alert.alert("Atenção", "Preencha todos os campos.");
    if (!token)
      return Alert.alert(
        "Atenção",
        "Aguarde o token do dispositivo ser capturado.",
      );
    setLoading(true);
    try {
      await supabase("/usuario", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          nome: name.trim(),
          email: email.trim().toLowerCase(),
          senha: password,
          token,
        }),
      });
      Alert.alert("Cadastro realizado", "Agora entre com seu e-mail e senha.");
      onRegistered();
    } catch (error) {
      Alert.alert("Não foi possível cadastrar", error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScreenScroll>
      <Brand />
      <Text style={styles.title}>Cadastro</Text>
      <Text style={styles.subtitle}>Crie sua conta para começar</Text>
      <Field
        label="Nome"
        value={name}
        onChangeText={setName}
        placeholder="Digite seu nome"
        autoCapitalize="words"
      />
      <Field
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        placeholder="Digite seu e-mail"
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Field
        label="Senha"
        value={password}
        onChangeText={setPassword}
        placeholder="Digite sua senha"
        secureTextEntry
      />
      <Field
        label="Token do aparelho"
        value={token}
        placeholder="Aguardando token..."
        editable={false}
      />
      <Text style={styles.tokenStatus}>{tokenStatus}</Text>
      <ActionButton title="Cadastrar" onPress={register} loading={loading} />
      <Footer text="Já tem uma conta?" action="Entrar" onPress={onLogin} />
    </ScreenScroll>
  );
}

function LoginScreen({ onRegister, onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function login() {
    if (!email.trim() || !password)
      return Alert.alert("Atenção", "Informe e-mail e senha.");
    setLoading(true);
    try {
      const result = await supabase(
        `/usuario?email=eq.${encodeURIComponent(email.trim().toLowerCase())}&senha=eq.${encodeURIComponent(password)}&select=*`,
      );
      if (!result.length)
        return Alert.alert(
          "Login inválido",
          "O e-mail ou a senha estão incorretos.",
        );
      onLogin(result[0]);
    } catch (error) {
      Alert.alert("Erro", "Não foi possível realizar o login.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScreenScroll>
      <Brand />
      <Text style={styles.title}>Login</Text>
      <Text style={styles.subtitle}>Acesse sua conta</Text>
      <Field
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        placeholder="Digite seu e-mail"
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Field
        label="Senha"
        value={password}
        onChangeText={setPassword}
        placeholder="Digite sua senha"
        secureTextEntry
      />
      <ActionButton title="Entrar" onPress={login} loading={loading} />
      <Footer
        text="Não tem uma conta?"
        action="Criar conta"
        onPress={onRegister}
      />
    </ScreenScroll>
  );
}

function NotificationScreen({ users, currentUser, onBack, onReload }) {
  const [selected, setSelected] = useState(null);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  async function send() {
    if (!selected) return Alert.alert("Atenção", "Selecione um usuário.");
    if (!message.trim()) return Alert.alert("Atenção", "Digite uma mensagem.");
    setLoading(true);
    try {
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: selected.token,
          sound: "default",
          title: title.trim() || "Nova notificação",
          body: message.trim(),
          data: { origem: "painel", remetente: currentUser?.email },
        }),
      }); ///////////////////////////////////////
      const result = await response.json();
      if (!response.ok || result.data?.status === "error")
        throw new Error("O serviço de notificações recusou o envio.");
      Alert.alert("Sucesso", `Notificação enviada para ${selected.nome}.`);
      setTitle("");
      setMessage("");
    } catch (error) {
      Alert.alert("Erro", error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScreenScroll>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.back}>‹</Text>
        </TouchableOpacity>
        <View>
          <Text style={styles.screenTitle}>Enviar Notificação</Text>
          <Text style={styles.screenSubtitle}>
            Envie uma notificação push para um usuário
          </Text>
        </View>
        <TouchableOpacity onPress={onReload}>
          <Text style={styles.reload}>↻</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.label}>Selecionar usuário</Text>
      <TouchableOpacity style={styles.select} onPress={() => setOpen(!open)}>
        <Text
          style={selected ? styles.selectText : styles.placeholder}
        >
          {selected?.nome || "Escolha um usuário"}
        </Text>
        <Text style={styles.chevron}>{open ? "⌃" : "⌄"}</Text>
      </TouchableOpacity>
      {open && (
        <View style={styles.options}>
          {users.map((user) => (
            <TouchableOpacity
              key={user.id || user.email}
              style={styles.option}
              onPress={() => {
                setSelected(user);
                setOpen(false);
              }}
            >
              <Text style={styles.optionText}>{user.nome}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      <Field
        label="Título"
        value={title}
        onChangeText={setTitle}
        placeholder="Digite o título da notificação"
      />
      <Field
        label="Mensagem"
        value={message}
        onChangeText={setMessage}
        placeholder="Digite a mensagem da notificação"
        multiline
        maxLength={200}
      />
      <Text style={styles.counter}>{message.length}/200</Text>
      <Text style={styles.info}>O token será usado automaticamente</Text>
      <ActionButton
        title="Enviar notificação"
        onPress={send}
        loading={loading}
      />
    </ScreenScroll>
  );
}

function ScreenScroll({ children }) {
  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}
function ActionButton({ title, onPress, loading }) {
  return (
    <TouchableOpacity
      style={styles.button}
      onPress={onPress}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={styles.buttonText}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}
function Footer({ text, action, onPress }) {
  return (
    <View style={styles.footer}>
      <Text style={styles.footerText}>{text} </Text>
      <TouchableOpacity onPress={onPress}>
        <Text style={styles.link}>{action}</Text>
      </TouchableOpacity>
    </View>
  );
}

/////////////////////////////////////////////////////////////////////// STYLES

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f7f9fc" },
  container: {
    flexGrow: 1,
    padding: 28,
    paddingTop: 52,
    justifyContent: "center",
  },
  brand: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: "#146bea",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  brandIcon: {
    color: "#fff",
    fontSize: 34,
    fontWeight: "800",
  },
  title: {
    color: "#182338",
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
  },
  subtitle: {
    color: "#6c7585",
    fontSize: 14,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 18,
  },
  field: { marginTop: 13 },
  label: { color: "#1b2435", fontSize: 13, fontWeight: "700", marginBottom: 7 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#dce2eb",
    borderRadius: 9,
    backgroundColor: "#fff",
    paddingHorizontal: 14,
    color: "#1b2435",
    fontSize: 14,
  },
  tokenStatus: { color: "#6c7585", fontSize: 12, marginTop: 8 },
  button: {
    minHeight: 48,
    backgroundColor: "#146bea",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
  },
  buttonText: { color: "#fff", fontSize: 15, fontWeight: "800" },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: 18 },
  footerText: { color: "#6c7585", fontSize: 13 },
  link: { color: "#146bea", fontSize: 13, fontWeight: "800" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 28,
    gap: 12,
  },
  back: { color: "#182338", fontSize: 34, lineHeight: 34 },
  reload: { color: "#146bea", fontSize: 25, marginLeft: "auto" },
  screenTitle: { color: "#182338", fontSize: 20, fontWeight: "800" },
  screenSubtitle: { color: "#6c7585", fontSize: 12, marginTop: 2 },
  select: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#dce2eb",
    borderRadius: 9,
    backgroundColor: "#fff",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectText: { color: "#1b2435" },
  placeholder: { color: "#98a2b3" },
  chevron: { color: "#657184", fontSize: 18 },
  options: {
    backgroundColor: "#fff",
    borderRadius: 8,
    marginTop: 4,
    elevation: 4,
    shadowColor: "#182338",
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  option: { padding: 14, borderBottomWidth: 1, borderBottomColor: "#eef1f5" },
  optionText: { color: "#182338", fontWeight: "600" },
  counter: { textAlign: "right", color: "#8993a3", fontSize: 11, marginTop: 5 },
  info: {
    color: "#2564b3",
    backgroundColor: "#e8f2ff",
    padding: 10,
    borderRadius: 7,
    fontSize: 12,
    marginTop: 16,
  },
  textarea: { minHeight: 110, textAlignVertical: "top", paddingTop: 13 },
  erro: { color: "#c62828" },
});
