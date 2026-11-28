{
  description = "社内セキュリティ研修の演習環境";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

  outputs = { self, nixpkgs }:
    let
      systems = [ "aarch64-darwin" "x86_64-darwin" "aarch64-linux" "x86_64-linux" ];
      forAll = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      devShells = forAll (pkgs: {
        default = pkgs.mkShell {
          # 演習の確かめ方で使うツール。docker は事前準備で入れたものを使う
          # nodejs は、アプリのコードの型チェック（npm run typecheck）に使う
          packages = [ pkgs.curl pkgs.jq pkgs.nodejs_24 ];
        };
      });
    };
}
