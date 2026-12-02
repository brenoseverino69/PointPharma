import api from './api';

export interface Farmacia {
    id: number;
    nome: string;
    endereco: string;
    contato: string;
    horarioFuncionamento: string;
    cnpj: string;
    email: string;
}

export type FarmaciaRequest = Omit<Farmacia, 'id'>;

export async function listarFarmacias(): Promise<Farmacia[]> {
    const resposta = await api.get<Farmacia[]>('/Farmacias');
    return resposta.data;
}

export async function buscarFarmaciaPorId(id: number): Promise<Farmacia> {
    const resposta = await api.get<Farmacia>(`/Farmacias/${id}`);
    return resposta.data;
}

export async function buscarMinhaFarmacia(): Promise<Farmacia | null> {
    const resposta = await api.get<Farmacia | null>('/Farmacias/minhas');
    return resposta.status === 204 ? null : resposta.data;
}

export async function criarFarmacia(dados: FarmaciaRequest): Promise<Farmacia> {
    const resposta = await api.post<Farmacia>('/Farmacias', dados);
    return resposta.data;
}

export async function atualizarFarmacia(id: number, dados: FarmaciaRequest): Promise<Farmacia> {
    const resposta = await api.put<Farmacia>(`/Farmacias/${id}`, dados);
    return resposta.data;
}
