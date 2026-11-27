# syntax=docker/dockerfile:1.7

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Lumina.sln ./
COPY src/Lumina.Domain/Lumina.Domain.csproj src/Lumina.Domain/
COPY src/Lumina.Api/Lumina.Api.csproj src/Lumina.Api/
COPY tests/Lumina.Api.Tests/Lumina.Api.Tests.csproj tests/Lumina.Api.Tests/

RUN dotnet restore Lumina.sln

COPY src ./src
COPY tests ./tests

RUN dotnet test Lumina.sln -c Release --no-restore
RUN dotnet publish src/Lumina.Api/Lumina.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080 \
    DOTNET_EnableDiagnostics=0

COPY --from=build /app/publish ./
USER app

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/health || exit 1

ENTRYPOINT ["dotnet", "Lumina.Api.dll"]
