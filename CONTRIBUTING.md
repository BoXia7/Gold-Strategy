# Contributing to Gold Strategy

Thank you for your interest in contributing to Gold Strategy! This document outlines how to get started, what we're looking for, and how to submit contributions.

## Vision

Gold Strategy is building the world's first memecoin with a real balance sheet. Every transaction fee buys physical gold, transforming speculation into asset-backed value. We're creating transparency, trust, and real financial narrative in crypto.

## How to Contribute

We welcome contributions in several areas:

### 1. **Smart Contract Development**
- Solana/Rust contract improvements
- Optimization for gas efficiency and security
- New features for Phase 2 (governance) and Phase 3 (redemptions)
- Security enhancements and risk mitigation

**Skills needed:**
- Rust
- Solana/Anchor framework
- DeFi protocols
- Smart contract security

### 2. **TypeScript/JavaScript Utilities**
- NAV calculator improvements
- Treasury tracking and dashboard enhancements
- Oracle integration tools
- Monitoring and alerting systems

**Skills needed:**
- TypeScript
- Web3.js / Anchor client libraries
- API integration
- Real-time data processing

### 3. **Documentation**
- Technical documentation
- User guides for redemption and governance
- Architecture diagrams
- Contributing guides (like this one!)

**Skills needed:**
- Technical writing
- Markdown
- Clear communication

### 4. **Testing & Auditing**
- Unit and integration tests
- Test coverage improvement
- Security audits
- Vulnerability reporting

**Skills needed:**
- Rust testing frameworks
- TypeScript testing (Jest, Mocha)
- Security best practices
- Solana program security

### 5. **Dashboard & Frontend**
- Treasury dashboard development
- Real-time gold holdings visualization
- NAV tracking interface
- Governance voting UI

**Skills needed:**
- React / Next.js
- TypeScript
- Web3.js integration
- Data visualization

## Getting Started

### Prerequisites

- **Node.js** v18+ and npm
- **Rust** v1.56+
- **Solana CLI** (latest version)
- **Anchor** framework
- Git

### Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/BoXia7/Gold-Strategy.git
   cd Gold-Strategy
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Build the smart contract:**
   ```bash
   anchor build
   ```

4. **Run tests:**
   ```bash
   anchor test
   ```

### Development Workflow

1. **Create a feature branch:**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes** and test thoroughly:
   ```bash
   npm run build
   npm run test
   ```

3. **Format your code:**
   ```bash
   npm run format
   ```

4. **Lint your code:**
   ```bash
   npm run lint
   ```

5. **Commit with clear messages:**
   ```bash
   git commit -m "feat: add gold price oracle integration"
   ```

6. **Push and open a Pull Request:**
   ```bash
   git push origin feature/your-feature-name
   ```

## Code Standards

### Rust (Smart Contracts)

- Follow [Solana program security best practices](https://docs.solana.com/developing/programming-model/security)
- Use clear variable and function names
- Add documentation comments for public functions
- Include error handling for all external calls
- Test all edge cases

**Example:**
```rust
/// Record gold purchase on-chain
/// 
/// # Arguments
/// * `gold_ounces` - Amount of gold purchased in troy ounces
/// * `purchase_price_usd` - Price paid in USD
pub fn record_gold_purchase(
    ctx: Context<RecordGoldPurchase>,
    gold_ounces: u64,
    purchase_price_usd: u64,
) -> Result<()> {
    // Implementation
}
```

### TypeScript

- Use strict mode (`"strict": true` in tsconfig.json)
- Add type annotations for all function parameters and returns
- Use meaningful variable names
- Add JSDoc comments for public functions
- Handle errors gracefully

**Example:**
```typescript
/**
 * Calculate Net Asset Value per token
 * @param totalGoldOunces - Total gold holdings in troy ounces
 * @param goldPrice - Current gold price in USD per ounce
 * @param tokenSupply - Total token supply
 * @returns NAV per token in USD
 */
export function calculateNAV(
  totalGoldOunces: number,
  goldPrice: number,
  tokenSupply: number
): number {
  // Implementation
}
```

### Documentation

- Use clear, concise language
- Include code examples where appropriate
- Explain "why" not just "what"
- Link to related documentation

## Testing Requirements

All contributions must include tests:

- **Smart contracts:** At least 80% code coverage
- **Utilities:** Comprehensive unit tests for all functions
- **Integration tests:** For critical workflows (fee → gold → NAV)

Run tests with:
```bash
npm run test
```

## Security Considerations

- **Do NOT** commit private keys or secrets to the repository
- **DO** follow Solana security best practices
- **DO** handle all error cases explicitly
- **DO** validate all inputs
- **DO** use safe math operations to prevent overflow/underflow

## Commit Message Format

Follow conventional commits:

```
type(scope): subject

body

footer
```

**Types:**
- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation
- `style:` Code style (formatting, missing semicolons, etc.)
- `refactor:` Code refactoring
- `test:` Adding or updating tests
- `chore:` Maintenance tasks

**Examples:**
```
feat(nav): add gold price oracle integration
fix(contract): prevent reentrancy in redemption
docs(readme): clarify NAV calculation formula
test(treasury): add balance sheet validation tests
```

## Pull Request Process

1. **Update documentation** - If your changes affect usage, update the README and relevant docs
2. **Add tests** - Include tests for your changes
3. **Request review** - Tag relevant maintainers
4. **Address feedback** - Respond promptly to review comments
5. **Squash commits** - Clean up your commit history if requested
6. **Merge** - Maintainers will merge once approved

### Pull Request Template

```markdown
## Description
Brief description of your changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests passed
- [ ] Local testing completed

## Checklist
- [ ] Code follows style guidelines
- [ ] No linting errors
- [ ] Documentation updated
- [ ] Comments added for complex logic
- [ ] No unnecessary console logs
```

## Code Review Guidelines

We appreciate your contributions! Reviews help maintain code quality. Please:

- Be respectful and constructive
- Suggest improvements clearly
- Ask questions if something is unclear
- Test the changes locally before approving

## Reporting Issues

Found a bug or have an idea? Great!

1. **Check existing issues** - Avoid duplicates
2. **Provide details:**
   - What you were trying to do
   - What went wrong
   - Steps to reproduce
   - Expected behavior
   - Actual behavior
   - Environment (OS, Node version, Solana CLI version, etc.)

## Security Issues

⚠️ **Never** open a public issue for security vulnerabilities.

Instead, email security@goldstrategy.xyz with:
- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if any)

We take security seriously and will coordinate disclosure responsibly.

## Roadmap & Priorities

### Phase 1 (Months 1-2): Launch
- ✅ Smart contract deployment
- ✅ Fee-to-gold mechanism
- ✅ Real-time NAV tracking
- ⏳ Community marketing
- ⏳ Initial gold purchases

**Help needed:** Contract auditing, NAV calculator optimization, treasury dashboard

### Phase 2 (Months 3-6): Governance
- ⏳ SPL Governance integration
- ⏳ Quarterly audit reports
- ⏳ Custodian selection voting
- ⏳ Redemption parameter voting

**Help needed:** Governance UI, audit report generation, voting mechanisms

### Phase 3 (Months 6+): Redemption
- ⏳ Full redemption mechanism
- ⏳ Institutional integrations
- ⏳ Multi-asset support (platinum, silver)
- ⏳ Advanced analytics

**Help needed:** Redemption logic, API integrations, analytics dashboard

## Communication

- **Discord:** [discord.gg/goldstrategy](https://discord.gg/goldstrategy) - Main community
- **GitHub Discussions:** For feature discussions and ideas
- **Issues:** For bug reports and specific tasks
- **Twitter:** [@GoldStrategyXYZ](https://twitter.com/goldstrategyxyz) - Announcements

## Recognition

Contributors are recognized:
- In the README under "Contributors"
- In release notes
- On the website and social media (if desired)

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

---

**Build a memecoin. Back it with metal. Change the narrative.**

Thank you for helping make Gold Strategy a success! 🪙
