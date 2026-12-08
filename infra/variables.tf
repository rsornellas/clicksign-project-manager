variable "alert_email" {
  type        = string
  description = "E-mail que recebe o alarme de custo do AWS Budgets e os alarmes da API."
}

variable "github_subject_prefix" {
  type        = string
  description = "Prefixo imutável do sub do token OIDC: dono e repositório com os ids numéricos."
  default     = "repo:rsornellas@33547753/clicksign-project-manager@1484158432"
}

variable "function_name" {
  type    = string
  default = "project-manager-api"
}

variable "front_url" {
  type        = string
  description = "Origem do front, a única liberada no CORS do bucket das Capas."
}
