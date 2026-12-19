"""Render a card using an isolated, short-lived Docker process."""
import json
import subprocess
import sys

# Fixed template. Input is plain text, never executable.
TEMPLATE = """
import html,json,sys,textwrap
title,body=json.load(sys.stdin)
print('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080">')
print('<rect width="1080" height="1080" fill="#172e30"/>')
for text,y,size,width,count,color in [(title,140,56,26,3,"#a5eac7"),(body,440,38,38,9,"white")]:
    for line in textwrap.wrap(text,width)[:count]:
        print(f'<text x="80" y="{y}" fill="{color}" font-family="monospace" font-size="{size}">{html.escape(line)}</text>')
        y+=size+22
print('</svg>')
"""


def render(title, body):
    payload = json.dumps([title[:200], body[:1000]])
    result = subprocess.run([
        "docker", "run", "--rm", "--pull=never", "-i", "--network=none",
        "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges",
        "--memory=96m", "--cpus=0.5", "--pids-limit=12", "--user=10001",
        "--entrypoint=python", "ano27-runtime-test", "-I", "-B", "-c", TEMPLATE,
    ], input=payload, capture_output=True, text=True, timeout=12, check=True)
    return result.stdout


if __name__ == "__main__":
    print(render(sys.argv[1], sys.argv[2]))
