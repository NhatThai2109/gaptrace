# Security policy

## Report privately

Sign in to GitHub and [report a vulnerability in GapTrace](https://github.com/NhatThai2109/gaptrace/security/advisories/new). The repository's **Security** tab also provides **Report a vulnerability**. See [GitHub's private reporting instructions](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately). If the private form is unavailable, keep the details offline. A public issue may request restoration of the reporting channel without disclosing the finding.

Include the affected commit or build, browser or CLI version, expected result, observed result and likely impact. Use the smallest **invented** dataset that demonstrates the problem. Incorrect clearances, hidden exposure, unexpected requests, leaked cells and unsafe exports all qualify.

Keep real files, credentials, private paths, account captures, certificates, logs and customer information out of the report and public discussions. If a secret has already been exposed, contact the system owner through an approved private channel and arrange revocation.

## Scope and response

Identify the affected release, [live deployment](docs/evidence/STATUS.md) or source revision. Include the build digest when possible. The [review fixes](docs/05-review.md) are included in the 1.0.0 candidate. There is no published maintenance window or guaranteed response time.

The maintainer can reproduce with synthetic inputs, assess affected revisions and coordinate a fix and disclosure privately. For a potentially incorrect clearance, stop relying on the result and preserve original evidence under your organization's access controls. [Threat model](docs/security.md) · [Ordinary bug reports](CONTRIBUTING.md)
