# Security Policy

[English](SECURITY.md) | [简体中文](SECURITY.zh-CN.md)

## Supported version

Security fixes are targeted at the latest repository version.

## Reporting

Do not open a public issue containing:

- cookies;
- session tokens;
- full HAR files;
- browser profiles;
- private Pinterest content;
- personal identifiers that are not necessary to reproduce the issue.

If no private reporting channel is configured for the repository, create a public issue containing only a minimal non-sensitive description and ask the maintainer for a secure contact path.

## Scope

Security-sensitive areas include:

- sanitization failures;
- accidental inclusion of private runtime data in release archives;
- unsafe path handling;
- arbitrary file overwrite;
- unexpected credential/profile reuse;
- untrusted response parsing.
