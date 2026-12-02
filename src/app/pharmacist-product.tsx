import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Header from '@/components/Header';
import Input from '@/components/Input';
import Button from '@/components/Button';
import { Product } from '@/data/types';
import { useAuth } from '@/context/AuthContext';
import { listarProdutosPorFarmacia, ProdutoRequest, criarProduto, atualizarProduto } from '@/services/produtos';
import { mensagemErroAutenticacao } from '@/services/autenticacao';
import { colors, fonts } from '@/theme';

interface FormularioProduto {
  nome: string;
  descricao: string;
  categoria: string;
  preco: string;
  precoAntigo: string;
  quantidadeEstoque: string;
}

const vazio: FormularioProduto = {
  nome: '',
  descricao: '',
  categoria: '',
  preco: '',
  precoAntigo: '',
  quantidadeEstoque: '0',
};

function valorNumerico(value: string): number {
  const normalized = value.trim();
  return Number(normalized.includes(',')
    ? normalized.replace(/\./g, '').replace(',', '.')
    : normalized);
}

function preencher(produto: Product): FormularioProduto {
  return {
    nome: produto.name,
    descricao: produto.description ?? '',
    categoria: produto.category,
    preco: produto.price.toFixed(2).replace('.', ','),
    precoAntigo: produto.oldPrice == null ? '' : produto.oldPrice.toFixed(2).replace('.', ','),
    quantidadeEstoque: String(produto.stock ?? 0),
  };
}

export default function PharmacistProductScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ farmaciaId?: string; produtoId?: string }>();
  const farmaciaId = Number(params.farmaciaId);
  const produtoId = params.produtoId ? Number(params.produtoId) : null;
  const [form, setForm] = useState<FormularioProduto>(vazio);
  const [carregando, setCarregando] = useState(!!produtoId);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    async function carregarProduto() {
      if (!produtoId || !farmaciaId) return;
      try {
        const produtos = await listarProdutosPorFarmacia(farmaciaId);
        const produto = produtos.find((item) => item.id === String(produtoId));
        if (!produto) {
          Alert.alert('Produto não encontrado', 'Ele pode ter sido removido ou não pertence à sua farmácia.');
          router.back();
          return;
        }
        if (ativo) setForm(preencher(produto));
      } catch (error) {
        Alert.alert('Não foi possível carregar', mensagemErroAutenticacao(error, 'Tente novamente.'));
        router.back();
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregarProduto();
    return () => { ativo = false; };
  }, [farmaciaId, produtoId, router]);

  const salvar = async () => {
    const preco = valorNumerico(form.preco);
    const precoAntigo = form.precoAntigo.trim() ? valorNumerico(form.precoAntigo) : null;
    const quantidadeEstoque = Number(form.quantidadeEstoque);
    if (form.nome.trim().length < 2 || form.categoria.trim().length < 2 || !Number.isFinite(preco) || preco < 0
      || (precoAntigo !== null && (!Number.isFinite(precoAntigo) || precoAntigo < 0))
      || !Number.isInteger(quantidadeEstoque) || quantidadeEstoque < 0) {
      Alert.alert('Confira os dados', 'Informe nome, categoria, preços válidos e estoque como número inteiro igual ou maior que zero.');
      return;
    }

    const dados: ProdutoRequest = {
      nome: form.nome.trim(),
      descricao: form.descricao.trim(),
      categoria: form.categoria.trim(),
      preco,
      precoAntigo,
      quantidadeEstoque,
    };
    setSalvando(true);
    try {
      if (produtoId) await atualizarProduto(produtoId, dados);
      else await criarProduto(dados);
      Alert.alert(produtoId ? 'Produto atualizado' : 'Produto cadastrado', 'As alterações foram salvas na sua farmácia.');
      router.back();
    } catch (error) {
      Alert.alert('Não foi possível salvar', mensagemErroAutenticacao(error, 'Confira os dados e tente novamente.'));
    } finally {
      setSalvando(false);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <Header title="Produto" icon="medkit" onBack={() => router.back()} />
        <View style={styles.center}><Text style={styles.title}>Entre para continuar</Text></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Header title={produtoId ? 'Editar produto' : 'Novo produto'} icon="medkit" onBack={() => router.back()} />
      {carregando ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.green} /><Text style={styles.helper}>Carregando produto...</Text></View>
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
            <Text style={styles.helper}>{produtoId ? 'Atualize os dados do produto já cadastrado.' : 'Cadastre um produto para disponibilizá-lo na sua farmácia.'}</Text>
            <Input label="NOME DO PRODUTO" value={form.nome} onChangeText={(nome) => setForm((state) => ({ ...state, nome }))} placeholder="Ex.: Vitamina C 500 mg" />
            <Input label="CATEGORIA" value={form.categoria} onChangeText={(categoria) => setForm((state) => ({ ...state, categoria }))} placeholder="Medicamentos, higiene, vitaminas..." />
            <Input label="DESCRIÇÃO" value={form.descricao} onChangeText={(descricao) => setForm((state) => ({ ...state, descricao }))} placeholder="Informações do produto" multiline style={styles.multiline} />
            <View style={styles.row}>
              <View style={{ flex: 1 }}><Input label="PREÇO (R$)" value={form.preco} onChangeText={(preco) => setForm((state) => ({ ...state, preco }))} placeholder="0,00" keyboardType="decimal-pad" /></View>
              <View style={{ flex: 1 }}><Input label="PREÇO ANTERIOR (R$)" value={form.precoAntigo} onChangeText={(precoAntigo) => setForm((state) => ({ ...state, precoAntigo }))} placeholder="Opcional" keyboardType="decimal-pad" /></View>
            </View>
            <Input label="QUANTIDADE EM ESTOQUE" value={form.quantidadeEstoque} onChangeText={(quantidadeEstoque) => setForm((state) => ({ ...state, quantidadeEstoque: quantidadeEstoque.replace(/\D/g, '') }))} placeholder="0" keyboardType="number-pad" />
            <Button title={salvando ? 'Salvando...' : produtoId ? 'Salvar edição' : 'Cadastrar produto'} onPress={salvar} variant="green" disabled={salvando} style={{ marginTop: 6 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F9FA' },
  container: { padding: 22, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { fontFamily: fonts.bold, color: colors.text, fontSize: 20 },
  helper: { fontFamily: fonts.regular, color: colors.muted, fontSize: 12, lineHeight: 18, marginBottom: 18 },
  row: { flexDirection: 'row', gap: 12 },
  multiline: { minHeight: 84, textAlignVertical: 'top', paddingTop: 12 },
});
