#!/bin/sh
# 一键构建 + 发布到云端。用法：npm run deploy
set -eu
cd "$(dirname "$0")/.."

SITE_ID="${SITE_ID:-37kv1yol2lqqip4sfao}"
if [ -z "${DEPLOY_CLI:-}" ]; then
  DEPLOY_CLI="$(ls -d /data/user/plugins/trae-remote-official/deployment/*/skills/deployment/scripts/trae-deploy 2>/dev/null | sort -V | tail -n 1)"
fi
if [ ! -f "$DEPLOY_CLI" ]; then
  echo "未找到部署 CLI，请确认 deployment 技能已安装" >&2
  exit 1
fi

npm run build
npm run check

TMP="$(mktemp -d "${TMPDIR:-/tmp}/trae-deploy.XXXXXX")"
mkdir -p "$TMP/public"
cp -R dist/. "$TMP/public/"
cp server.js run.sh build.sh "$TMP/"
chmod 755 "$TMP/build.sh" "$TMP/run.sh"

cat > "$TMP/package.json" <<'JSON'
{
  "name": "admin-prototype",
  "version": "2.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=20" }
}
JSON

cat > "$TMP/execution.json" <<'JSON'
{"schema_version":1,"build":{"runtime_key":"nodejs20","build_script":"build.sh","output_dir":"dist","environment":{},"timeout_seconds":1800},"runtime":{"runtime_key":"nodejs20","start_script":"run.sh","port":8000,"environment":{}}}
JSON

TITLE="${1:-管理后台原型 v7 - Vite 工程化重构}"

sh "$DEPLOY_CLI" deployments create \
  --site-id "$SITE_ID" \
  --title "$TITLE" \
  --description "按 Vite 工程重构：框架与内容分离，菜单只维护 src/menu.js，页面位于 public/pages 且使用英文 slug，图片统一由 media/ 打包供运行时使用。源支持：Axure 导出页与手写页。" \
  --type function-web \
  --source-dir "$TMP" \
  --execution-config "$TMP/execution.json" \
  --app-tags 123,134 > /tmp/deploy-result.json

DEP_ID="$(node -e "const d=require('/tmp/deploy-result.json');process.stdout.write(d.data.deployment_id)")"
echo "部署已提交：$DEP_ID"

sh "$DEPLOY_CLI" deployments wait --deployment-id "$DEP_ID" > /tmp/deploy-wait.json || true
node -e "
const d=require('/tmp/deploy-wait.json');
const s=d.data&&d.data.deployment&&d.data.deployment.status;
console.log('部署状态:',s,'(9=成功)');
if(s!==9) process.exit(1);
"
rm -rf "$TMP"
echo "完成：https://${SITE_ID}.traesite.cn"
