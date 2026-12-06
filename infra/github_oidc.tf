locals {
  state_bucket = "clicksign-project-manager-tfstate-829443430650"
  state_lock   = "infra/terraform.tfstate.tflock"
}

resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_policy_document" "github_assume" {
  for_each = {
    read  = "repo:${var.github_repository}:pull_request"
    write = "repo:${var.github_repository}:ref:refs/heads/main"
  }

  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = [each.value]
    }
  }
}

resource "aws_iam_role" "github_read" {
  name                 = "github-actions-read"
  assume_role_policy   = data.aws_iam_policy_document.github_assume["read"].json
  max_session_duration = 3600
}

resource "aws_iam_role_policy_attachment" "github_read" {
  role       = aws_iam_role.github_read.name
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

data "aws_iam_policy_document" "github_read_lock" {
  statement {
    actions   = ["s3:PutObject", "s3:DeleteObject"]
    resources = ["arn:aws:s3:::${local.state_bucket}/${local.state_lock}"]
  }
}

resource "aws_iam_role_policy" "github_read_lock" {
  name   = "terraform-lock"
  role   = aws_iam_role.github_read.id
  policy = data.aws_iam_policy_document.github_read_lock.json
}

resource "aws_iam_role" "github_write" {
  name                 = "github-actions-write"
  assume_role_policy   = data.aws_iam_policy_document.github_assume["write"].json
  max_session_duration = 3600
}

resource "aws_iam_role_policy_attachment" "github_write" {
  role       = aws_iam_role.github_write.name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}
