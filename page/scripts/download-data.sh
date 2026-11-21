#!/bin/sh
# Downloads the current data file from the private site bucket to
# real-data.json, which is gitignored. Needs AWS credentials for the account
# the stack is deployed to.
set -eu

STACK=UsjTicketPricesSnapshot
REGION=ap-northeast-1
TARGET="$(dirname "$0")/../real-data.json"

bucket=$(aws cloudformation describe-stacks \
  --stack-name "$STACK" \
  --region "$REGION" \
  --query "Stacks[0].Outputs[?OutputKey=='SiteBucketName'] | [0].OutputValue" \
  --output text)

if [ -z "$bucket" ] || [ "$bucket" = "None" ]; then
  echo "The $STACK stack has no SiteBucketName output. Deploy the stack, then try again." >&2
  exit 1
fi

aws s3 cp "s3://$bucket/data.json" "$TARGET" --region "$REGION"
