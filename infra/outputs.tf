output "api_url" {
  value = aws_lambda_function_url.live.function_url
}

output "function_name" {
  value = aws_lambda_function.api.function_name
}

output "github_read_role_arn" {
  value = aws_iam_role.github_read.arn
}

output "github_write_role_arn" {
  value = aws_iam_role.github_write.arn
}

output "covers_bucket" {
  value = aws_s3_bucket.covers.bucket
}
output "probe_function_name" {
  value = aws_lambda_function.probe.function_name
}
