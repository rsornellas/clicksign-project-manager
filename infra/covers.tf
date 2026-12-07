data "aws_caller_identity" "current" {}

resource "aws_s3_bucket" "covers" {
  bucket = "clicksign-project-manager-covers-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_public_access_block" "covers" {
  bucket = aws_s3_bucket.covers.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "covers" {
  bucket = aws_s3_bucket.covers.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_cors_configuration" "covers" {
  bucket = aws_s3_bucket.covers.id

  cors_rule {
    allowed_origins = [var.front_url]
    allowed_methods = ["POST", "GET"]
    allowed_headers = ["*"]
    max_age_seconds = 3000
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "covers" {
  bucket = aws_s3_bucket.covers.id

  rule {
    id     = "abandoned-uploads"
    status = "Enabled"

    filter {
      prefix = "uploads/"
    }

    expiration {
      days = 1
    }
  }
}

data "aws_iam_policy_document" "api_covers" {
  statement {
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.covers.arn}/*"]
  }

  statement {
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.covers.arn]
  }
}

resource "aws_iam_role_policy" "api_covers" {
  name   = "covers"
  role   = aws_iam_role.api.id
  policy = data.aws_iam_policy_document.api_covers.json
}
