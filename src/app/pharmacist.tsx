import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Header from '@/components/Header';
import Input from '@/components/Input';
import Button from '@/components/Button';
import { useAuth } from '@/context/AuthContext';
import { Product } from '@/data/types';
import {
  atualizarEstoque,
  listarProdutosPorFarmacia,
  listarProdutosSemFarmacia,
  vincularProdutoExistente,
} from '@/services/produtos';
import {
  atualizarFarmacia,
  buscarMinhaFarmacia,
  criarFarmacia,
  Farmacia,
  FarmaciaRequest,
} from '@/services/farmacias';
import { mensagemErroAutenticacao } from '@/services/autenticacao';
import { colors, fonts } from '@/theme';

type FarmaciaForm = Omit<FarmaciaRequest, 'cnpj'> & { cnpj: string };

const emptyFarmacia: FarmaciaForm = {
  nome: '',
  endereco: '',
  contato: '',
  horarioFuncionamento: '',
  cnpj: '',
  email: '',
};

function formatarCnpj(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

function farmaciaParaFormulario(farmacia: Farmacia): FarmaciaForm {
  return {
    nome: farmacia.nome,
    endereco: farmacia.endereco,
    contato: farmacia.contato,
    horarioFuncionamento: farmacia.horarioFuncionamento,
    cnpj: formatarCnpj(farmacia.cnpj),
    email: farmacia.email,
  };
}

function reais(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function PharmacistScreen() {
  const router = useRouter();
  const { user, loading: loadingUser } = useAuth();
  const [farmacia, setFarmacia] = useState<Farmacia | null>(null);
  const [produtos, setProdutos] = useState<Product[]>([]);
  const [produtosSemFarmacia, setProdutosSemFarmacia] = useState<Product[]>([]);
  const [form, setForm] = useState<FarmaciaForm>(emptyFarmacia);
  const [editandoFarmacia, setEditandoFarmacia] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [salvandoFarmacia, setSalvandoFarmacia] = useState(false);
  const [estoques, setEstoques] = useState<Record<string, string>>({});
  const [salvandoEstoque, setSalvandoEstoque] = useState<string | null>(null);
  const [vinculandoProduto, setVinculandoProduto] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!user) return;
    setCarregando(true);
    try {
      const minhaFarmacia = await buscarMinhaFarmacia();
      setFarmacia(minhaFarmacia);
      setForm(minhaFarmacia ? farmaciaParaFormulario(minhaFarmacia) : { ...emptyFarmacia, email: user.email });
      setEditandoFarmacia(!minhaFarmacia);

      if (minhaFarmacia) {
        const [itens, antigos] = await Promise.all([
          listarProdutosPorFarmacia(minhaFarmacia.id),
          listarProdutosSemFarmacia(),
        ]);
        setProdutos(itens);
        setProdutosSemFarmacia(antigos);
        setEstoques(Object.fromEntries(itens.map((produto) => [produto.id, String(produto.stock ?? 0)])));
      } else {
        setProdutos([]);
        setProdutosSemFarmacia([]);
      }
    } catch (error) {
      Alert.alert('Não foi possível carregar', mensagemErroAutenticacao(error, 'Verifique sua conexão e tente novamente.'));
    } finally {
      setCarregando(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { void carregar(); }, [carregar]));

  const salvarFarmacia = async () => {
    const cnpj = form.cnpj.replace(/\D/g, '');
    if (form.nome.trim().length < 2 || form.endereco.trim().length < 5 || form.contato.trim().length < 8
      || form.horarioFuncionamento.trim().length < 3 || cnpj.length !== 14
      || !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      Alert.alert('Confira os dados', 'Preencha os campos e informe um CNPJ com 14 números e um e-mail válido.');
      return;
    }

    const dados: FarmaciaRequest = { ...form, cnpj };
    setSalvandoFarmacia(true);
    try {
      const salva = farmacia
        ? await atualizarFarmacia(farmacia.id, dados)
        : await criarFarmacia(dados);
      setFarmacia(salva);
      setForm(farmaciaParaFormulario(salva));
      setEditandoFarmacia(false);
      Alert.alert(farmacia ? 'Farmácia atualizada' : 'Farmácia cadastrada', 'Agora você pode gerenciar os produtos e o estoque.');
      await carregar();
    } catch (error) {
      Alert.alert('Não foi possível salvar', mensagemErroAutenticacao(error, 'Confira os dados e tente novamente.'));
    } finally {
      setSalvandoFarmacia(false);
    }
  };

  const salvarEstoque = async (produto: Product) => {
    const valorEstoque = estoques[produto.id]?.trim() ?? '';
    const quantidade = Number(valorEstoque);
    if (!valorEstoque || !Number.isInteger(quantidade) || quantidade < 0) {
      Alert.alert('Estoque inválido', 'Informe um número inteiro igual ou maior que zero.');
      return;
    }

    setSalvandoEstoque(produto.id);
    try {
      const atualizado = await atualizarEstoque(Number(produto.id), quantidade);
      setProdutos((atuais) => atuais.map((item) => item.id === atualizado.id ? atualizado : item));
      setEstoques((atuais) => ({ ...atuais, [produto.id]: String(quantidade) }));
    } catch (error) {
      Alert.alert('Não foi possível alterar o estoque', mensagemErroAutenticacao(error, 'Tente novamente.'));
    } finally {
      setSalvandoEstoque(null);
    }
  };

  const vincular = async (produto: Product) => {
    setVinculandoProduto(produto.id);
    try {
      const vinculado = await vincularProdutoExistente(Number(produto.id));
      setProdutos((atuais) => [...atuais, vinculado].sort((a, b) => a.name.localeCompare(b.name)));
      setProdutosSemFarmacia((atuais) => atuais.filter((item) => item.id !== produto.id));
      setEstoques((atuais) => ({ ...atuais, [produto.id]: String(vinculado.stock ?? 0) }));
    } catch (error) {
      Alert.alert('Não foi possível vincular', mensagemErroAutenticacao(error, 'Tente novamente.'));
    } finally {
      setVinculandoProduto(null);
    }
  };

  if (loadingUser || (!!user && carregando)) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <Header title="Área do farmacêutico" icon="medical" onBack={() => router.back()} />
        <View style={styles.loading}><ActivityIndicator size="large" color={colors.green} /><Text style={styles.muted}>Carregando...</Text></View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <Header title="Área do farmacêutico" icon="medical" onBack={() => router.back()} />
        <View style={styles.guest}>
          <View style={styles.heroIcon}><Ionicons name="lock-closed-outline" size={30} color={colors.primary} /></View>
          <Text style={styles.title}>Entre para continuar</Text>
          <Text style={styles.muted}>A área de gerenciamento exige uma conta PointPharma.</Text>
          <Button title="Ir para o login" onPress={() => router.replace('/')} variant="green" style={{ marginTop: 20 }} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Header title="Área do farmacêutico" icon="medical" onBack={() => router.back()} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.intro}>
            <Text style={styles.title}>{farmacia ? farmacia.nome : 'Cadastre sua farmácia'}</Text>
            <Text style={styles.muted}>
              {farmacia ? 'Edite os dados da farmácia, produtos e quantidades em estoque.' : 'Os produtos e o estoque ficarão vinculados à sua conta.'}
            </Text>
          </View>

          {editandoFarmacia ? (
            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>{farmacia ? 'Dados da farmácia' : 'Cadastro da farmácia'}</Text>
              <Input label="NOME DA FARMÁCIA" value={form.nome} onChangeText={(value) => setForm((state) => ({ ...state, nome: value }))} placeholder="Nome fantasia" />
              <Input label="ENDEREÇO" value={form.endereco} onChangeText={(value) => setForm((state) => ({ ...state, endereco: value }))} placeholder="Rua, número, cidade" />
              <Input label="TELEFONE DE CONTATO" value={form.contato} onChangeText={(value) => setForm((state) => ({ ...state, contato: value }))} placeholder="(00) 00000-0000" keyboardType="phone-pad" />
              <Input label="HORÁRIO DE FUNCIONAMENTO" value={form.horarioFuncionamento} onChangeText={(value) => setForm((state) => ({ ...state, horarioFuncionamento: value }))} placeholder="Segunda a sábado, 8h às 20h" />
              <Input label="CNPJ" value={form.cnpj} onChangeText={(value) => setForm((state) => ({ ...state, cnpj: formatarCnpj(value) }))} placeholder="00.000.000/0000-00" keyboardType="number-pad" maxLength={18} />
              <Input label="E-MAIL DA FARMÁCIA" value={form.email} onChangeText={(value) => setForm((state) => ({ ...state, email: value }))} placeholder="farmacia@email.com" keyboardType="email-address" autoCapitalize="none" />
              <Button title={salvandoFarmacia ? 'Salvando...' : farmacia ? 'Salvar dados da farmácia' : 'Cadastrar farmácia'} onPress={salvarFarmacia} variant="green" disabled={salvandoFarmacia} />
              {!!farmacia && <TouchableOpacity onPress={() => { setForm(farmaciaParaFormulario(farmacia)); setEditandoFarmacia(false); }} style={styles.cancel}><Text style={styles.linkText}>Cancelar</Text></TouchableOpacity>}
            </View>
          ) : (
            <>
              <TouchableOpacity style={styles.pharmacySummary} onPress={() => setEditandoFarmacia(true)}>
                <View style={styles.summaryIcon}><Ionicons name="business-outline" size={23} color={colors.primary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{farmacia?.nome}</Text>
                  <Text style={styles.muted}>{farmacia?.endereco}</Text>
                  <Text style={styles.muted}>{farmacia?.contato} · CNPJ {farmacia?.cnpj}</Text>
                </View>
                <Ionicons name="create-outline" size={21} color={colors.primary} />
              </TouchableOpacity>

              <View style={styles.sectionHeader}>
                <View><Text style={styles.sectionTitle}>Produtos da farmácia</Text><Text style={styles.muted}>{produtos.length} cadastrados</Text></View>
                <TouchableOpacity style={styles.addButton} onPress={() => router.push({ pathname: '/pharmacist-product', params: { farmaciaId: String(farmacia!.id) } })}>
                  <Ionicons name="add" size={18} color="#fff" /><Text style={styles.addButtonText}>Novo</Text>
                </TouchableOpacity>
              </View>

              {produtos.length === 0 ? (
                <View style={styles.empty}><Ionicons name="medkit-outline" size={26} color={colors.muted} /><Text style={styles.muted}>Nenhum produto vinculado ainda.</Text></View>
              ) : produtos.map((produto) => (
                <View key={produto.id} style={styles.productCard}>
                  <View style={styles.productTop}>
                    <View style={styles.productIcon}><Ionicons name="medkit-outline" size={19} color={colors.primary} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{produto.name}</Text>
                      <Text style={styles.muted}>{produto.category} · {reais(produto.price)}</Text>
                    </View>
                    <TouchableOpacity accessibilityLabel={`Editar ${produto.name}`} onPress={() => router.push({ pathname: '/pharmacist-product', params: { farmaciaId: String(farmacia!.id), produtoId: produto.id } })} style={styles.editButton}>
                      <Ionicons name="create-outline" size={20} color={colors.primary} />
                    </TouchableOpacity>
                  </View>
                  {!!produto.description && <Text style={styles.description}>{produto.description}</Text>}
                  <View style={styles.stockRow}>
                    <View style={{ flex: 1 }}>
                      <Input label="QUANTIDADE EM ESTOQUE" value={estoques[produto.id] ?? ''} onChangeText={(value) => setEstoques((atual) => ({ ...atual, [produto.id]: value.replace(/\D/g, '') }))} keyboardType="number-pad" placeholder="0" />
                    </View>
                    <TouchableOpacity style={[styles.stockButton, salvandoEstoque === produto.id && { opacity: 0.55 }]} onPress={() => void salvarEstoque(produto)} disabled={salvandoEstoque === produto.id}>
                      <Text style={styles.stockButtonText}>{salvandoEstoque === produto.id ? 'Salvando' : 'Atualizar'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {produtosSemFarmacia.length > 0 && (
                <View style={styles.legacySection}>
                  <Text style={styles.sectionTitle}>Produtos antigos sem farmácia</Text>
                  <Text style={styles.muted}>Vincule à sua farmácia os produtos que já estavam cadastrados e ainda não tinham uma farmácia associada.</Text>
                  {produtosSemFarmacia.map((produto) => (
                    <View key={produto.id} style={styles.legacyRow}>
                      <View style={{ flex: 1 }}><Text style={styles.cardTitle}>{produto.name}</Text><Text style={styles.muted}>{reais(produto.price)} · estoque {produto.stock ?? 0}</Text></View>
                      <TouchableOpacity style={styles.linkButton} onPress={() => void vincular(produto)} disabled={vinculandoProduto === produto.id}>
                        <Text style={styles.linkButtonText}>{vinculandoProduto === produto.id ? 'Vinculando...' : 'Vincular'}</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F9FA' },
  container: { padding: 20, paddingBottom: 40 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  guest: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  heroIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: '#E4F3F5', alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  intro: { marginBottom: 18 },
  title: { fontFamily: fonts.bold, fontSize: 21, color: colors.text },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 4, lineHeight: 18 },
  panel: { backgroundColor: '#fff', borderRadius: 18, padding: 18, borderWidth: 1, borderColor: '#E7EFF0' },
  sectionTitle: { fontFamily: fonts.bold, color: colors.text, fontSize: 16 },
  cancel: { alignItems: 'center', paddingVertical: 12 },
  linkText: { fontFamily: fonts.medium, color: colors.primary, fontSize: 13 },
  pharmacySummary: { backgroundColor: '#fff', borderRadius: 17, padding: 15, borderWidth: 1, borderColor: '#E7EFF0', flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 25 },
  summaryIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#EAF6F7', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  addButton: { backgroundColor: colors.green, borderRadius: 11, paddingHorizontal: 13, height: 38, flexDirection: 'row', alignItems: 'center', gap: 4 },
  addButtonText: { fontFamily: fonts.bold, color: '#fff', fontSize: 12 },
  empty: { alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: 16, padding: 22 },
  productCard: { backgroundColor: '#fff', borderRadius: 16, padding: 15, borderWidth: 1, borderColor: '#E7EFF0', marginBottom: 11 },
  productTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  productIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#EAF6F7', alignItems: 'center', justifyContent: 'center' },
  editButton: { padding: 6 },
  description: { fontFamily: fonts.regular, color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 8 },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  stockButton: { backgroundColor: colors.primary, paddingHorizontal: 12, height: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: -10 },
  stockButtonText: { fontFamily: fonts.bold, color: '#fff', fontSize: 11 },
  legacySection: { marginTop: 18, backgroundColor: '#EEF7F8', borderRadius: 16, padding: 15 },
  legacyRow: { paddingTop: 13, marginTop: 13, borderTopWidth: 1, borderTopColor: '#DCEAEC', flexDirection: 'row', alignItems: 'center', gap: 12 },
  linkButton: { borderWidth: 1, borderColor: colors.primary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  linkButtonText: { fontFamily: fonts.bold, color: colors.primary, fontSize: 11 },
});
