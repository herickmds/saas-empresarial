/** Erros de domínio. A camada HTTP traduz cada tipo para o status adequado. */
export class DomainError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

/** Regra de negócio violada (HTTP 422). */
export class BusinessRuleError extends DomainError {
  constructor(message: string, code = "regra_de_negocio") {
    super(message, code);
    this.name = "BusinessRuleError";
  }
}

/** Usuário autenticado sem permissão para a ação (HTTP 403). */
export class ForbiddenError extends DomainError {
  constructor(message = "Você não tem permissão para esta ação.") {
    super(message, "sem_permissao");
    this.name = "ForbiddenError";
  }
}

/** Recurso inexistente (HTTP 404). */
export class NotFoundError extends DomainError {
  constructor(entity: string) {
    super(`${entity} não encontrado.`, "nao_encontrado");
    this.name = "NotFoundError";
  }
}

/** Conflito de unicidade, como e-mail ou CNPJ já cadastrado (HTTP 409). */
export class ConflictError extends DomainError {
  constructor(message: string) {
    super(message, "conflito");
    this.name = "ConflictError";
  }
}
