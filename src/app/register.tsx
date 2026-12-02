import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, fonts } from '@/theme';
import Input from '@/components/Input';
import Button from '@/components/Button';
import { useAuth } from '@/context/AuthContext';

type Form = { name: string; email: string; password: string; birth: string };

const maskDate = (t: string): string => {
  const d = t.replace(/\D/g, '').slice(0, 8);
  if (d.length > 4) return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
  if (d.length > 2) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return d;
};

const validDate = (s: string): boolean => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (!m) return false;
  const dd = Number(m[1]);
  const mm = Number(m[2]);
  const yyyy = Number(m[3]);
  const d = new Date(yyyy, mm - 1, dd);
  return (
    d.getFullYear() === yyyy && d.getMonth() === mm - 1 && d.getDate() === dd &&
    d <= new Date() && yyyy > 1900
  );
};

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const [form, setForm] = useState<Form>({ name: '', email: '', password: '', birth: '' });
  const [errors, setErrors] = useState<Partial<Form>>({});
  const [submitting, setSubmitting] = useState(false);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    const e: Partial<Form> = {};
    if (form.name.trim().length < 3) e.name = 'Informe seu nome completo';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'E-mail inválido';
    if (!/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(form.password)) e.password = '8 caracteres, com maiúscula, minúscula, número e símbolo';
    if (!validDate(form.birth)) e.birth = 'Data inválida (DD/MM/AAAA)';
    setErrors(e);
    if (Object.keys(e).length) return;

    const [dia, mes, ano] = form.birth.split('/');
    setSubmitting(true);
    const res = await register({
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      birth: `${ano}-${mes}-${dia}`,
    });
    setSubmitting(false);
    if (!res.ok) {
      Alert.alert('Erro', res.error);
      return;
    }
    Alert.alert(
      'Confirme seu e-mail',
      'Enviamos um link para ativar sua conta. Abra o e-mail e depois entre no aplicativo.',
      [{ text: 'Ir para o login', onPress: () => router.replace('/') }],
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', marginTop: 30, marginBottom: 30 }}>
            <Text style={styles.title}>Crie uma nova conta</Text>
            <Text style={styles.sub}>
              Já possui uma conta?{' '}
              <Text style={styles.link} onPress={() => router.replace('/')}>Entre aqui</Text>
            </Text>
          </View>

          <Input bg={colors.gray} label="NOME" value={form.name} onChangeText={set('name')} placeholder="Seu nome" error={errors.name} autoCapitalize="words" />
          <Input bg={colors.gray} label="EMAIL" value={form.email} onChangeText={set('email')} placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" error={errors.email} />
          <Input bg={colors.gray} label="SENHA" value={form.password} onChangeText={set('password')} placeholder="Crie uma senha" secure error={errors.password} />
          <Input bg={colors.gray} label="DATA DE NASCIMENTO" value={form.birth} onChangeText={(t) => set('birth')(maskDate(t))} placeholder="__/__/____" keyboardType="number-pad" error={errors.birth} />

          <View style={{ height: 30 }} />
          <Button title={submitting ? 'Criando conta...' : 'Cadastrar'} onPress={submit} disabled={submitting} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  container: { flexGrow: 1, padding: 28, paddingBottom: 40 },
  title: { fontFamily: fonts.bold, fontSize: 30, color: colors.text, textAlign: 'center', lineHeight: 38 },
  sub: { fontFamily: fonts.regular, fontSize: 12, color: '#000', marginTop: 6 },
  link: { color: colors.primary, textDecorationLine: 'underline' },
});
