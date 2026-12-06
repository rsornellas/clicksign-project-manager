variable "alert_email" {
  type        = string
  description = "E-mail que recebe o alarme de custo do AWS Budgets."
}

variable "github_repository" {
  type    = string
  default = "rsornellas/clicksign-project-manager"
}

variable "function_name" {
  type    = string
  default = "project-manager-api"
}
