locals {
  probe_name = "${var.function_name}-probe"
}

resource "aws_cloudwatch_log_group" "probe" {
  name              = "/aws/lambda/${local.probe_name}"
  retention_in_days = 14
}

resource "aws_iam_role" "probe" {
  name               = "${local.probe_name}-lambda"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

data "aws_iam_policy_document" "probe_logs" {
  statement {
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.probe.arn}:*"]
  }
}

resource "aws_iam_role_policy" "probe_logs" {
  name   = "logs"
  role   = aws_iam_role.probe.id
  policy = data.aws_iam_policy_document.probe_logs.json
}

resource "aws_lambda_function" "probe" {
  function_name    = local.probe_name
  role             = aws_iam_role.probe.arn
  runtime          = "provided.al2023"
  architectures    = ["arm64"]
  handler          = "bootstrap"
  filename         = data.archive_file.placeholder.output_path
  source_code_hash = data.archive_file.placeholder.output_base64sha256
  memory_size      = 128
  timeout          = 20

  environment {
    variables = {
      HEALTH_URL = "${aws_lambda_function_url.live.function_url}health"
    }
  }

  logging_config {
    log_format = "Text"
    log_group  = aws_cloudwatch_log_group.probe.name
  }

  lifecycle {
    ignore_changes = [filename, source_code_hash]
  }

  depends_on = [aws_iam_role_policy.probe_logs]
}

resource "aws_lambda_function_event_invoke_config" "probe" {
  function_name          = aws_lambda_function.probe.function_name
  maximum_retry_attempts = 0
}

data "aws_iam_policy_document" "scheduler_assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "probe_scheduler" {
  name               = "${local.probe_name}-scheduler"
  assume_role_policy = data.aws_iam_policy_document.scheduler_assume.json
}

data "aws_iam_policy_document" "probe_invoke" {
  statement {
    actions   = ["lambda:InvokeFunction"]
    resources = [aws_lambda_function.probe.arn]
  }
}

resource "aws_iam_role_policy" "probe_invoke" {
  name   = "invoke-probe"
  role   = aws_iam_role.probe_scheduler.id
  policy = data.aws_iam_policy_document.probe_invoke.json
}

resource "aws_scheduler_schedule" "probe" {
  name                = local.probe_name
  schedule_expression = "rate(30 minutes)"

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_lambda_function.probe.arn
    role_arn = aws_iam_role.probe_scheduler.arn

    retry_policy {
      maximum_retry_attempts = 0
    }
  }
}

resource "aws_cloudwatch_metric_alarm" "probe_errors" {
  alarm_name          = "${local.probe_name}-errors"
  alarm_description   = "O vigia não recebeu 200 do /health em duas tentativas, mesmo sem usuário usando a API."
  namespace           = "AWS/Lambda"
  metric_name         = "Errors"
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]

  dimensions = {
    FunctionName = aws_lambda_function.probe.function_name
  }
}
