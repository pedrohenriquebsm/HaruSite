/** Rótulos e regras de status compartilhados entre loja e admin. */ 

export const PAYMENT_LABEL: Record<string, string> = {
  pending: "Pendente",
  in_process: "Em análise",
  in_mediation: "Em mediação",
  approved: "Aprovado",
  authorized: "Autorizado",
  rejected: "Recusado",
  cancelled: "Cancelado",
  refunded: "Estornado",
  charged_back: "Contestado",
};

export const SHIPPING_LABEL: Record<string, string> = {
  pending: "A enviar",
  preparing: "Em preparo",
  shipped: "Enviado",
  delivered: "Entregue",
  cancelled: "Cancelado",
};

export const RETURN_STATUS_LABEL: Record<string, string> = {
  requested: "Solicitada",
  approved: "Aprovada",
  rejected: "Recusada",
  received: "Produto recebido",
  refunded: "Reembolsada",
  closed: "Encerrada",
  cancelled: "Cancelada",
};

export const REFUND_STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  processing: "Processando",
  succeeded: "Concluído",
  failed: "Falhou",
  cancelled: "Cancelado",
};

export const RETURN_KIND_LABEL: Record<string, string> = {
  cancellation: "Cancelamento",
  return: "Devolução",
};

export function isPaid(status: string) {
  return status === "approved" || status === "authorized";
}
