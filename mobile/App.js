import React, { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView,
  StatusBar, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import * as SecureStore from "expo-secure-store";

const apiUrl = (process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === "android" ? "http://10.0.2.2:5000/api" : "http://127.0.0.1:5000/api")).replace(/\/$/, "");
const tokenKey = "courier.session";
const blank = { name: "", mobile: "", email: "", address: "", pincode: "", city: "", state: "" };
const bookRoles = ["SUPER_ADMIN", "ADMIN", "MANAGER", "BOOKING_USER"];
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

async function request(path, token, body) {
  const response = await fetch(apiUrl + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(token && { Authorization: "Bearer " + token }),
      ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.message || "Request failed."), { status: response.status });
  return data;
}

function Field({ label, value, onChange, keys, secret = false, limit }) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} style={styles.input} value={value} onChangeText={onChange}
      keyboardType={keys} secureTextEntry={secret} maxLength={limit}
      autoCapitalize={keys === "email-address" || secret ? "none" : "sentences"} />
  </View>;
}

function Action({ title, onPress, secondary = false, disabled = false }) {
  return <Pressable accessibilityRole="button" disabled={disabled}
    onPress={onPress} style={[styles.button, secondary && styles.secondary, disabled && styles.disabled]}>
    <Text style={secondary ? styles.secondaryText : styles.buttonText}>{title}</Text>
  </Pressable>;
}

function Choices({ values, current, select }) {
  return <View style={styles.row}>{values.map(([key, title]) =>
    <Action key={key} title={title} secondary={key !== current} onPress={() => select(key)} />)}</View>;
}

function Contact({ value, update, recipient = false }) {
  const fields = recipient ? ["name", "email", "address", "city", "state", "pincode"]
    : ["name", "email", "address", "pincode"];
  return fields.map((key) => <Field key={key} label={key[0].toUpperCase() + key.slice(1)}
    keys={key === "pincode" ? "number-pad" : key === "email" ? "email-address" : undefined}
    limit={key === "pincode" ? 6 : 200} value={value[key]}
    onChange={(text) => update({ ...value, [key]: text })} />);
}

function Booking({ token, onSaved }) {
  const [couriers, setCouriers] = useState([]);
  const [courier, setCourier] = useState("");
  const [sender, setSender] = useState(blank);
  const [receiver, setReceiver] = useState(blank);
  const [recent, setRecent] = useState([]);
  const [awbNumber, setAwbNumber] = useState("");
  const [shipmentType, setType] = useState("DOCUMENT");
  const [mode, setMode] = useState("AIR");
  const [weightGrams, setWeight] = useState("");
  const [pieces, setPieces] = useState("1");
  const [declaredValue, setDeclared] = useState("0");
  const [description, setDescription] = useState("");
  const [paymentMode, setPayment] = useState("CASH");
  const [whatsappConsent, setConsent] = useState(false);
  const [quote, setQuote] = useState(null);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const quoteKey = [courier, receiver.city, shipmentType, mode, weightGrams].join("|");
  useEffect(() => {
    let relevant = true;
    request("/couriers", token).then((data) => {
      if (!relevant) return;
      const active = (data.couriers || data.data || []).filter((item) => item.isActive);
      setCouriers(active);
      setCourier(active[0]?._id || "");
    }).catch((failure) => { if (relevant) setError(failure.message); });
    return () => { relevant = false; };
  }, [token]);

  async function run(task) {
    setError("");
    setBusy(true);
    try { await task(); } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  }

  async function lookup() {
    if (!/^\d{10}$/.test(sender.mobile)) throw new Error("Enter the consignor’s 10-digit mobile number.");
    const result = await request("/walk-in-bookings/sender-history/" + sender.mobile, token);
    if (result.sender) setSender({ ...blank, ...result.sender });
    setRecent(result.recentReceivers || []);
  }

  async function getQuote() {
    const result = await request("/tariff-calculator/calculate", token, { courier, destination: receiver.city,
      shipmentType, mode, shipmentWeight: Number(weightGrams) });
    setQuote({ key: quoteKey, amount: result.charges.totalAmount });
  }

  async function save() {
    const selection = await request("/awb-selection/select", token, { courier, shipmentType,
      method: awbNumber.trim() ? "MANUAL" : "AUTO", awbNumber: awbNumber.trim() });
    const result = await request("/walk-in-bookings", token, { courier, sender, receiver,
      awbId: selection.data.awbId, shipmentType, mode, weightGrams, pieces, declaredValue, description, paymentMode, whatsappConsent });
    setSaved(result.booking);
    onSaved();
  }

  if (saved) return <View style={styles.card}>
    <Text style={styles.heading}>Booking confirmed</Text>
    <Text style={styles.text}>AWB {saved.awbNumber}</Text>
    <Text style={styles.text}>{currency.format(saved.charges.totalAmount)}</Text>
    {saved.paymentMode !== "CASH" && <Action title="Open online payment" disabled={busy}
      onPress={() => run(async () => {
        const { url } = await request("/payments/walk-in/" + saved._id + "/link", token, {});
        if (url) await Linking.openURL(url);
      })} />}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <Action title="New booking" secondary onPress={() => {
      setSaved(null); setSender(blank); setReceiver(blank); setQuote(null); setRecent([]); setAwbNumber("");
      setWeight(""); setPieces("1"); setDeclared("0"); setDescription(""); setConsent(false); setError("");
    }} />
  </View>;

  return <View style={styles.card}>
    <Text style={styles.heading}>Walk-in booking</Text>
    <Text style={styles.label}>Courier</Text>
    {couriers.length ? <Choices values={couriers.map((item) => [item._id, item.courierName])} current={courier}
      select={setCourier} /> : <Text style={styles.text}>Add an active courier in the web app.</Text>}
    <Text style={styles.subheading}>Consignor</Text>
    <Field label="Consignor mobile" value={sender.mobile} keys="number-pad" limit={10}
      onChange={(mobile) => { setSender({ ...blank, mobile }); setRecent([]); }} />
    <Action title="Find saved sender" secondary disabled={busy} onPress={() => run(lookup)} />
    <Contact value={sender} update={setSender} />
    <Text style={styles.subheading}>Consignee</Text>
    {recent.map((item) => <Action key={item.id} title={item.name + " · " + item.address} secondary
      onPress={() => setReceiver({ ...blank, ...item })} />)}
    {recent.length > 0 && <Action title="Enter a new consignee" secondary onPress={() => setReceiver(blank)} />}
    <Field label="Consignee mobile" value={receiver.mobile} keys="number-pad" limit={10}
      onChange={(mobile) => setReceiver({ ...receiver, mobile })} />
    <Contact value={receiver} update={setReceiver} recipient />
    <Text style={styles.subheading}>Shipment</Text>
    <Choices values={[["DOCUMENT", "Document"], ["NON_DOCUMENT", "Non-document"], ["PARCEL", "Parcel"]]}
      current={shipmentType} select={setType} />
    <Choices values={[["AIR", "Air"], ["SURFACE", "Surface"]]} current={mode} select={setMode} />
    <Field label="Weight in grams" value={weightGrams} onChange={setWeight} keys="number-pad" />
    <Field label="Pieces" value={pieces} onChange={setPieces} keys="number-pad" />
    <Field label="Declared value in ₹" value={declaredValue} onChange={setDeclared} keys="decimal-pad" />
    <Field label="Shipment contents" value={description} onChange={setDescription} />
    <Field label="AWB number · leave blank for automatic allocation" value={awbNumber} onChange={setAwbNumber} />
    <Choices values={[["CASH", "Cash"], ["UPI", "UPI"], ["CARD", "Card"]]} current={paymentMode} select={setPayment} />
    <View style={styles.row}>
      <Switch accessibilityLabel="Both contacts opted in to WhatsApp" value={whatsappConsent} onValueChange={setConsent} />
      <Text style={styles.text}>Both contacts opted in to WhatsApp</Text>
    </View>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {quote?.key === quoteKey && <Text style={styles.subheading}>{currency.format(quote.amount)}</Text>}
    <Action title="Calculate tariff" secondary disabled={busy || !courier} onPress={() => run(getQuote)} />
    <Action title={busy ? "Please wait…" : "Confirm booking"} disabled={busy || quote?.key !== quoteKey}
      onPress={() => run(save)} />
  </View>;
}

export default function App() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [screen, setScreen] = useState("home");
  const [register, setRegister] = useState(false);
  const [auth, setAuth] = useState({ name: "", mobile: "", email: "", password: "", confirmPassword: "" });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stats, setStats] = useState(null);

  useEffect(() => {
    async function restore() {
      try {
        const savedToken = await SecureStore.getItemAsync(tokenKey);
        if (savedToken) {
          const account = await request("/auth/me", savedToken);
          setToken(savedToken);
          setUser(account.user);
        }
      } catch (failure) {
        if ([401, 403].includes(failure.status)) await SecureStore.deleteItemAsync(tokenKey);
      } finally { setReady(true); }
    }
    void restore();
  }, []);

  useEffect(() => {
    if (!token || screen !== "home") return;
    let active = true;
    request("/dashboard", token).then((data) => { if (active) setStats(data); })
      .catch(() => { if (active) setStats(null); });
    return () => { active = false; };
  }, [token, screen]);

  async function submit() {
    setError(""); setNotice(""); setBusy(true);
    try {
      const data = await request("/auth/" + (register ? "register" : "login"), "", register ? auth : { login: auth.email, password: auth.password, platform: "MOBILE" });
      if (register) { setRegister(false); setNotice(data.message); return; }
      await SecureStore.setItemAsync(tokenKey, data.token);
      setToken(data.token); setUser(data.user);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); setAuth((current) => ({ ...current, password: "", confirmPassword: "" })); }
  }

  async function logout() {
    await SecureStore.deleteItemAsync(tokenKey);
    setToken(""); setUser(null); setStats(null); setScreen("home");
  }

  return <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.shell}>
    <StatusBar barStyle="light-content" />
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.banner}><Text style={styles.brand}>Courier Billing</Text>
        <Text style={styles.bannerText}>{user ? user.name : "Courier operations"}</Text></View>
      {!ready ? <ActivityIndicator /> : !user ? <View style={styles.card}>
        <Text style={styles.heading}>{register ? "Register account" : "Sign in"}</Text>
        {(register ? ["name", "mobile", "email", "password", "confirmPassword"] : ["email", "password"]).map((key) =>
          <Field key={key} label={key === "confirmPassword" ? "Confirm password" : key === "email" && !register ? "Email or mobile" : key[0].toUpperCase() + key.slice(1)}
            value={auth[key]} secret={key === "password" || key === "confirmPassword"}
            keys={key === "email" ? "email-address" : key === "mobile" ? "phone-pad" : undefined}
            onChange={(value) => setAuth((old) => ({ ...old, [key]: value }))} />)}
        {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {notice && <Text style={styles.text}>{notice}</Text>}
        <Action title={register ? "Request approval" : "Sign in"} disabled={busy} onPress={submit} />
        <Action title={register ? "Back to sign in" : "Create an account"} secondary disabled={busy}
          onPress={() => { setRegister(!register); setError(""); setNotice(""); }} />
      </View> : <>
        <Choices current={screen} select={setScreen} values={[
          ["home", "Dashboard"], ...(bookRoles.includes(user.role) ? [["booking", "Book"]] : []), ["profile", "Profile"]]} />
        {screen === "booking" ? <Booking token={token} onSaved={() => setStats(null)} />
          : screen === "profile" ? <View style={styles.card}>
            <Text style={styles.heading}>My profile</Text>
            {[user.name, user.email, user.mobile, user.role?.replaceAll("_", " ")].filter(Boolean)
              .map((value) => <Text key={value} style={styles.text}>{value}</Text>)}
            <Action title="Sign out" secondary onPress={logout} />
          </View> : <View style={styles.card}>
            <Text style={styles.heading}>Operations dashboard</Text>
            <Text style={styles.text}>Today’s bookings · {stats ? stats.walkInBookings + stats.creditBookings : "—"}</Text>
            <Text style={styles.text}>Walk-in collections · {stats ? currency.format(stats.collected) : "—"}</Text>
            <Text style={styles.text}>Available AWBs · {stats?.availableAWBs ?? "—"}</Text>
          </View>}
      </>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: "#eef3fb" },
  page: { padding: 16, paddingTop: 55, paddingBottom: 48, gap: 16 },
  banner: { backgroundColor: "#10213d", borderRadius: 20, padding: 20, gap: 5 },
  brand: { color: "#ffffff", fontSize: 26, fontWeight: "700" },
  bannerText: { color: "#c3d3ea", fontSize: 15 },
  card: { backgroundColor: "#ffffff", borderRadius: 18, padding: 17, gap: 12 },
  heading: { color: "#15233b", fontSize: 22, fontWeight: "700" },
  subheading: { color: "#15233b", fontSize: 17, fontWeight: "700", marginTop: 8 },
  text: { color: "#334d6d", fontSize: 15, flexShrink: 1 },
  field: { gap: 5 },
  label: { color: "#334d6d", fontSize: 14, fontWeight: "600" },
  input: { borderWidth: 1, borderColor: "#c8d4e5", borderRadius: 9, padding: 10, color: "#15233b", minHeight: 44 },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  button: { backgroundColor: "#184dba", borderRadius: 9, paddingHorizontal: 13, paddingVertical: 12, minHeight: 44 },
  buttonText: { color: "#ffffff", fontWeight: "700" },
  secondary: { backgroundColor: "#e9f0fb" },
  secondaryText: { color: "#16458f", fontWeight: "600" },
  disabled: { opacity: 0.5 },
  error: { color: "#a92724", fontWeight: "600" },
});
