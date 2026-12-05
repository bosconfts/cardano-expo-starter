# Cardano Expo Starter

Conecte um app React Native / Expo a uma carteira Cardano no celular.

[English](README.md)

O CIP-30 injeta `window.cardano` em páginas web, então apps nativos não conseguem usá-lo. Este kit conecta por WalletConnect v2, com o namespace `cip34` do [SDK da VESPR](https://github.com/vespr-wallet/wallet_connect_cardano). Ele inclui:

- Polyfills do Hermes já configurados
- O hook `useCardanoMobile`: conectar, desconectar, saldo, UTxOs e assinatura de mensagens (CIP-8)
- Um app de demonstração que abre a VESPR no mesmo celular ou mostra um QR code para outro aparelho

O kit é voltado à VESPR na rede de testes **preprod**.

## Como rodar

Você precisa do Node.js 22, de um celular Android com a VESPR em preprod e do [Android Studio](https://docs.expo.dev/get-started/set-up-your-environment/) (ou Xcode, para iOS). O Expo Go não funciona, porque o kit usa módulos nativos.

1. Instale:

   ```bash
   git clone https://github.com/bosconfts/cardano-expo-starter.git
   cd cardano-expo-starter
   npm install
   ```

2. Crie um project ID gratuito em [cloud.reown.com](https://cloud.reown.com). Copie `.env.example` para `.env.local` e cole o ID:

   ```
   EXPO_PUBLIC_REOWN_PROJECT_ID=seu_project_id
   ```

3. Compile e abra o app:

   ```bash
   npx expo run:android   # ou: npx expo run:ios
   ```

A VESPR para iOS ainda não aceita o link no mesmo aparelho. Nesse caso, use o QR code.

**Problema conhecido:** depois de ser fechada por completo, a VESPR para Android deixa de responder aos apps que já estavam conectados. Os pedidos de assinatura não aparecem, e ela pode pedir para encerrar a conexão atual. Desconecte o app dentro da VESPR e conecte de novo.

## Como usar o hook

Envolva seu app com o provider, como em [App.tsx](App.tsx), e depois:

```tsx
import { useCardanoMobile } from './src/cardano';

function Carteira() {
  const { address, isConnected, isConnecting, connect, disconnect, signData } = useCardanoMobile();

  if (!isConnected) {
    return <Button title="Conectar" disabled={isConnecting} onPress={() => connect()} />;
  }
  return <Button title="Assinar" onPress={() => signData('Olá, Cardano!')} />;
}
```

| | |
|---|---|
| `address` | Endereço bech32, ou `null` |
| `isConnected`, `isConnecting`, `isReady` | Estado da conexão. `isReady` é `false` enquanto a última sessão é restaurada |
| `pairing` | Durante a espera pela aprovação, `pairing.deepLink` é o link para exibir como QR code |
| `connect({ openWallet })` | Abre a carteira. Passe `false` para só mostrar o QR code |
| `disconnect()` | Encerra a sessão ou cancela uma conexão pendente |
| `signData(message)` | Retorna `{ signature, key }` |
| `getFunds()` | Retorna `{ lovelace, utxos }`, lidos da blockchain pela API pública [Koios](https://koios.rest), então funciona com a carteira fechada |

`connect` e `signData` lançam um `CardanoWalletError` quando o usuário recusa.

Para usar o kit em um app existente, copie `src/cardano`, instale as dependências e os `overrides` do [package.json](package.json) e importe `src/cardano/polyfills` na primeira linha do arquivo de entrada.

## Como funciona

```
suas telas → useCardanoMobile → CardanoTransport → carteira
                                └ WalletConnectTransport (cip34)
```

O hook conhece apenas a interface `CardanoTransport`, em [types.ts](src/cardano/types.ts).

- **Adicionar um método:** chame `transport.request('getRewardAddresses')` em uma nova função de [useCardanoMobile.tsx](src/cardano/useCardanoMobile.tsx). Qualquer nome de método do CIP-30 funciona.
- **Adicionar um transporte:** implemente `CardanoTransport` (por exemplo, deep links do CIP-0186) e passe-o ao provider no lugar do que está em [config.ts](src/config.ts).
- **Usar outra carteira:** defina `walletScheme` em [config.ts](src/config.ts). A carteira precisa suportar o namespace `cip34`.

## Testes

```bash
npm run typecheck
npm test
```

Com um project ID configurado, `npm test` também executa a conexão completa no relay real do WalletConnect, com uma carteira simulada.

## Dependências que merecem atenção

- `@walletconnect/sign-client` está fixado na 2.21.8, a última versão Apache-2.0. As seguintes usam uma licença com limites comerciais. Confira antes de atualizar.
- O `npm audit` aponta `decode-uri-component`, que vem com essa versão. A falha afeta a leitura de URLs não confiáveis; este kit só cria links de pareamento e não os lê.

## Licença

[MIT](LICENSE)
