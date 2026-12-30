import {BaseCommand} from '../base-command.js'
import {MarketError} from './errors.js'

/**
 * 云市场命令基类 (模板方法模式): 覆写 oclif 的 catch 钩子, 业务错误只打印信息并以非零码退出。
 */
export abstract class MarketCommand extends BaseCommand {
  protected async catch(error: Error & {exitCode?: number}): Promise<unknown> {
    if (error instanceof MarketError) {
      this.logToStderr(error.message)
      process.exitCode = 1
      return undefined
    }

    return super.catch(error)
  }
}
